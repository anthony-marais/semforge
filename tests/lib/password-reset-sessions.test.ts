import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { describe, expect, it, vi } from "vitest";

// Exercise Better Auth itself with the application's actual password policy.
// Only persistence and email delivery are replaced; no external services are used.
const { auth: applicationAuth } =
	await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");

const baseURL = "http://localhost:3000";
const oldPassword = "Original-test-password-123!";
const newPassword = "Replacement-test-password-456!";

async function createFixture() {
	const database: Record<string, Record<string, unknown>[]> = {
		user: [],
		account: [],
		session: [],
		verification: [],
	};
	const resetTokens: string[] = [];
	const auth = betterAuth({
		baseURL,
		secret: "password-reset-session-regression-test-secret-only",
		database: memoryAdapter(database),
		emailAndPassword: {
			...applicationAuth.options.emailAndPassword,
			requireEmailVerification: false,
			sendResetPassword: async ({ token }) => {
				resetTokens.push(token);
			},
		},
		session: applicationAuth.options.session,
		rateLimit: { enabled: false },
		logger: { level: "error" },
	});

	async function request(path: string, body?: object, cookie?: string) {
		return auth.handler(
			new Request(`${baseURL}/api/auth${path}`, {
				method: body ? "POST" : "GET",
				headers: {
					"Content-Type": "application/json",
					Origin: baseURL,
					...(cookie ? { Cookie: cookie } : {}),
				},
				...(body ? { body: JSON.stringify(body) } : {}),
			}),
		);
	}

	function cookieFrom(response: Response) {
		const cookie = response.headers
			.getSetCookie()
			.find((value) => value.startsWith("better-auth.session_token="))
			?.split(";")[0];
		expect(cookie).toBeDefined();
		return cookie ?? "";
	}

	async function signIn(email: string, password = oldPassword) {
		const response = await request("/sign-in/email", { email, password });
		expect(response.status).toBe(200);
		return cookieFrom(response);
	}

	async function session(cookie: string) {
		const response = await request("/get-session", undefined, cookie);
		expect(response.status).toBe(200);
		return response.json();
	}

	for (const email of ["owner@example.com", "other@example.com"]) {
		const response = await request("/sign-up/email", {
			email,
			password: oldPassword,
			name: "Session test user",
		});
		expect(response.status).toBe(200);
	}
	const firstSession = await signIn("owner@example.com");
	const secondSession = await signIn("owner@example.com");
	const otherUserSession = await signIn("other@example.com");

	async function requestReset() {
		const response = await request("/request-password-reset", {
			email: "owner@example.com",
		});
		expect(response.status).toBe(200);
		const token = resetTokens.at(-1);
		expect(token).toBeDefined();
		return token ?? "";
	}

	return {
		database,
		firstSession,
		secondSession,
		otherUserSession,
		request,
		requestReset,
		session,
		signIn,
		cookieFrom,
	};
}

describe("password reset session revocation", () => {
	it("enables server-side session revocation in the application", () => {
		expect(
			applicationAuth.options.emailAndPassword?.revokeSessionsOnPasswordReset,
		).toBe(true);
	});

	it("revokes every existing session after a successful reset, but not another user's", async () => {
		const fixture = await createFixture();
		expect(await fixture.session(fixture.firstSession)).not.toBeNull();
		expect(await fixture.session(fixture.secondSession)).not.toBeNull();
		const token = await fixture.requestReset();
		const response = await fixture.request("/reset-password", {
			token,
			newPassword,
		});

		expect(response.status).toBe(200);
		expect(await fixture.session(fixture.firstSession)).toBeNull();
		expect(await fixture.session(fixture.secondSession)).toBeNull();
		expect(await fixture.session(fixture.otherUserSession)).not.toBeNull();
		expect(
			(
				await fixture.request("/sign-in/email", {
					email: "owner@example.com",
					password: oldPassword,
				})
			).status,
		).toBe(401);
		const freshSession = await fixture.signIn("owner@example.com", newPassword);
		expect(await fixture.session(freshSession)).not.toBeNull();
	});

	it("does not revoke sessions just because a reset email was requested", async () => {
		const fixture = await createFixture();
		await fixture.requestReset();

		expect(await fixture.session(fixture.firstSession)).not.toBeNull();
		expect(await fixture.session(fixture.secondSession)).not.toBeNull();
	});

	it.each(["invalid", "expired"])(
		"does not revoke sessions or change the password for an %s reset token",
		async (kind) => {
			const fixture = await createFixture();
			const token = await fixture.requestReset();
			if (kind === "expired") {
				for (const verification of fixture.database.verification ?? []) {
					verification.expiresAt = new Date(0);
				}
			}
			const response = await fixture.request("/reset-password", {
				token: kind === "invalid" ? "not-a-valid-reset-token" : token,
				newPassword,
			});

			expect(response.status).toBe(400);
			expect(await fixture.session(fixture.firstSession)).not.toBeNull();
			expect(await fixture.session(fixture.secondSession)).not.toBeNull();
			await fixture.signIn("owner@example.com");
		},
	);

	it("does not revoke a new session when a spent reset token is reused", async () => {
		const fixture = await createFixture();
		const token = await fixture.requestReset();
		expect(
			(await fixture.request("/reset-password", { token, newPassword })).status,
		).toBe(200);
		const freshSession = await fixture.signIn("owner@example.com", newPassword);

		const response = await fixture.request("/reset-password", {
			token,
			newPassword: oldPassword,
		});

		expect(response.status).toBe(400);
		expect(await fixture.session(freshSession)).not.toBeNull();
		await fixture.signIn("owner@example.com", newPassword);
	});

	it("keeps sessions and the reset link valid when the new password is rejected", async () => {
		const fixture = await createFixture();
		const token = await fixture.requestReset();
		const rejected = await fixture.request("/reset-password", {
			token,
			newPassword: "short",
		});

		expect(rejected.status).toBe(400);
		expect(await fixture.session(fixture.firstSession)).not.toBeNull();
		expect(await fixture.session(fixture.secondSession)).not.toBeNull();
		expect(
			(await fixture.request("/reset-password", { token, newPassword })).status,
		).toBe(200);
		expect(await fixture.session(fixture.firstSession)).toBeNull();
		expect(await fixture.session(fixture.secondSession)).toBeNull();
	});

	it("continues to revoke other sessions during an authenticated password change", async () => {
		const fixture = await createFixture();
		const response = await fixture.request(
			"/change-password",
			{
				currentPassword: oldPassword,
				newPassword,
				revokeOtherSessions: true,
			},
			fixture.firstSession,
		);

		expect(response.status).toBe(200);
		expect(await fixture.session(fixture.secondSession)).toBeNull();
		expect(await fixture.session(fixture.cookieFrom(response))).not.toBeNull();
		expect(await fixture.session(fixture.otherUserSession)).not.toBeNull();
	});
});
