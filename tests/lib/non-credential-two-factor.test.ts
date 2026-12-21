import { createEmailVerificationToken } from "better-auth/api";
import { describe, expect, it, vi } from "vitest";

import {
	isSecondFactorFreeSignIn,
	twoFactorVerifyLocation,
} from "@/lib/auth/two-factor-challenge";

import {
	AuthCookieJar,
	authTestOrigin,
	authTestSecret,
	createTwoFactorFixture,
} from "../support/auth-fixture";

async function socialFixture() {
	const f = await createTwoFactorFixture();
	const context = await f.auth.$context;
	const provider = context.socialProviders.find(
		(candidate) => typeof candidate !== "function" && candidate.id === "google",
	);
	if (!provider || typeof provider === "function")
		throw new Error("Missing test provider");
	provider.getUserInfo = async () => ({
		user: {
			email: "owner@example.com",
			name: "Test user",
			emailVerified: true,
		},
		data: { sub: "test-google-user" },
	});
	return f;
}

describe("second-factor enforcement for non-credential sign-in", () => {
	it("registers the challenge guard in the application auth configuration", async () => {
		const { auth } =
			await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
		expect(
			auth.options.plugins?.some(
				(plugin) => plugin.id === "two-factor-challenge",
			),
		).toBe(true);
	});
	it("gates the browser OAuth callback before returning to the application", async () => {
		const f = await socialFixture();
		const context = await f.auth.$context;
		const provider = context.socialProviders.find(
			(candidate) =>
				typeof candidate !== "function" && candidate.id === "google",
		);
		if (!provider || typeof provider === "function")
			throw new Error("Missing test provider");
		provider.validateAuthorizationCode = async () => ({
			accessToken: "test-only-access-token",
		});
		const start = await f.request("/sign-in/social", {
			provider: "google",
			callbackURL: "/dashboard/settings?tab=billing",
			disableRedirect: true,
		});
		const { url } = (await start.json()) as { url: string };
		const state = new URL(url).searchParams.get("state");
		const jar = new AuthCookieJar().store(start);
		const callback = await f.request(
			`/callback/google?code=test-only-code&state=${encodeURIComponent(state ?? "")}`,
			undefined,
			jar.cookie,
		);
		expect(callback.status).toBe(302);
		const target = new URL(callback.headers.get("location") ?? "");
		expect(target.pathname).toBe("/auth/verify");
		expect(target.searchParams.get("redirectTo")).toBe(
			"/dashboard/settings?tab=billing",
		);
		expect(f.database.session).toHaveLength(0);
		expect(jar.store(callback).cookie).not.toContain("session_token=");
	});
	it("fails closed when challenge persistence fails", async () => {
		const f = await socialFixture();
		const context = await f.auth.$context;
		vi.spyOn(
			context.internalAdapter,
			"createVerificationValue",
		).mockRejectedValueOnce(new Error("Test database failure"));
		const response = await f.request("/sign-in/social", {
			provider: "google",
			idToken: { token: "verified-test-token" },
		});
		expect(response.ok).toBe(false);
		expect(f.database.session).toHaveLength(0);
		expect(new AuthCookieJar().store(response).cookie).not.toContain(
			"session_token=",
		);
	});
	it.each([1, 2])(
		"fails closed when verification hook %i blocks challenge persistence",
		async (blockedWrite) => {
			const f = await socialFixture();
			const context = await f.auth.$context;
			const original = context.internalAdapter.createVerificationValue.bind(
				context.internalAdapter,
			);
			const createVerificationValue = vi.spyOn(
				context.internalAdapter,
				"createVerificationValue",
			);
			if (blockedWrite === 2)
				createVerificationValue.mockImplementationOnce(original);
			createVerificationValue.mockResolvedValueOnce(null);

			const response = await f.request("/sign-in/social", {
				provider: "google",
				idToken: { token: "verified-test-token" },
			});
			expect(response.ok).toBe(false);
			expect(f.database.session).toHaveLength(0);
			const cookie = new AuthCookieJar().store(response).cookie;
			expect(cookie).not.toContain("session_token=");
			expect(cookie).not.toContain("two_factor=");
		},
	);
	it("returns a challenge instead of a usable session after social sign-in", async () => {
		const f = await socialFixture();
		const result = await f.request("/sign-in/social", {
			provider: "google",
			idToken: { token: "verified-test-token" },
		});
		expect(result.status).toBe(200);
		expect(await result.json()).toMatchObject({ twoFactorRedirect: true });
		const jar = new AuthCookieJar().store(result);
		expect(jar.cookie).toContain("two_factor=");
		expect(jar.cookie).not.toContain("session_token=");
		expect(
			await (await f.request("/get-session", undefined, jar.cookie)).json(),
		).toBeNull();
		expect(f.database.session).toHaveLength(0);
		const finished = await f.request(
			"/two-factor/verify-backup-code",
			{ code: f.backupCodes[0] },
			jar.cookie,
		);
		expect(finished.status).toBe(200);
		expect(
			await (
				await f.request("/get-session", undefined, jar.store(finished).cookie)
			).json(),
		).not.toBeNull();
	});

	it("leaves social sign-in unchanged for users without two-factor authentication", async () => {
		const f = await socialFixture();
		for (const user of f.database.user ?? []) user.twoFactorEnabled = false;
		const result = await f.request("/sign-in/social", {
			provider: "google",
			idToken: { token: "verified-test-token" },
		});
		expect(await result.json()).not.toHaveProperty("twoFactorRedirect");
		expect(new AuthCookieJar().store(result).cookie).toContain(
			"session_token=",
		);
	});

	it("challenges automatic email-link sign-in and keeps the destination", async () => {
		const f = await createTwoFactorFixture();
		for (const user of f.database.user ?? []) user.emailVerified = false;
		const token = await createEmailVerificationToken(
			authTestSecret,
			"owner@example.com",
		);
		const callback = "/dashboard/settings?tab=security";
		const result = await f.request(
			`/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(callback)}`,
		);
		expect(result.status).toBe(302);
		const location = new URL(
			result.headers.get("location") ?? "",
			authTestOrigin,
		);
		expect(location.pathname).toBe("/auth/verify");
		expect(location.searchParams.get("redirectTo")).toBe(callback);
		expect(f.database.session).toHaveLength(0);
		expect(new AuthCookieJar().store(result).cookie).toContain("two_factor=");
	});

	it("does not challenge email verification for an already authenticated session", async () => {
		const f = await createTwoFactorFixture();
		const finished = await f.request(
			"/two-factor/verify-backup-code",
			{ code: f.backupCodes[0] },
			f.challenge.cookie,
		);
		const jar = new AuthCookieJar().store(finished);
		for (const user of f.database.user ?? []) user.emailVerified = false;
		const token = await createEmailVerificationToken(
			authTestSecret,
			"owner@example.com",
		);
		const result = await f.request(
			`/verify-email?token=${encodeURIComponent(token)}&callbackURL=/dashboard`,
			undefined,
			jar.cookie,
		);
		expect(result.headers.get("location")).not.toContain("/auth/verify?");
		expect(
			await (
				await f.request("/get-session", undefined, jar.store(result).cookie)
			).json(),
		).not.toBeNull();
	});

	it("does not let a forged session cookie bypass an email-link challenge", async () => {
		const f = await createTwoFactorFixture();
		for (const user of f.database.user ?? []) user.emailVerified = false;
		const token = await createEmailVerificationToken(
			authTestSecret,
			"owner@example.com",
		);
		const result = await f.request(
			`/verify-email?token=${encodeURIComponent(token)}&callbackURL=/dashboard`,
			undefined,
			"better-auth.session_token=forged",
		);
		expect(result.headers.get("location")).toContain("/auth/verify?");
		expect(f.database.session).toHaveLength(0);
	});

	it("limits wrong-code attempts on social challenges", async () => {
		const f = await socialFixture();
		const result = await f.request("/sign-in/social", {
			provider: "google",
			idToken: { token: "verified-test-token" },
		});
		const jar = new AuthCookieJar().store(result);
		for (let attempt = 0; attempt < 12; attempt++) {
			await f.request(
				"/two-factor/verify-backup-code",
				{ code: "wrong-code" },
				jar.cookie,
			);
		}
		const finish = await f.request(
			"/two-factor/verify-backup-code",
			{ code: f.backupCodes[0] },
			jar.cookie,
		);
		expect(finish.ok).toBe(false);
		expect(f.database.session).toHaveLength(0);
	});

	it.each([
		"/callback/google",
		"/oauth2/callback/provider",
		"/sign-in/social",
		"/verify-email",
		"/magic-link/verify",
	])("covers %s", (path) => {
		expect(isSecondFactorFreeSignIn(path)).toBe(true);
	});
	it.each([
		"/passkey/verify-authentication",
		"/two-factor/verify-totp",
		"/admin/impersonate-user",
		undefined,
	])("does not interfere with %s", (path) => {
		expect(isSecondFactorFreeSignIn(path)).toBe(false);
	});
	it.each([
		"https://evil.example",
		"javascript:alert(1)",
		"//evil.example",
		"https://%",
	])("never redirects verification off-site for %s", (location) => {
		const target = new URL(twoFactorVerifyLocation(location, authTestOrigin));
		expect(target.origin).toBe(authTestOrigin);
		expect(target.pathname).toBe("/auth/verify");
	});
});
