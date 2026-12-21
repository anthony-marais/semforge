import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { organization } from "better-auth/plugins";
import { describe, expect, it } from "vitest";

const baseURL = "http://localhost:3000";
const password = "Security-regression-password-123!";

function createFixture() {
	const database: Record<
		| "user"
		| "account"
		| "session"
		| "verification"
		| "organization"
		| "member"
		| "invitation",
		Record<string, unknown>[]
	> = {
		user: [],
		account: [],
		session: [],
		verification: [],
		organization: [],
		member: [],
		invitation: [],
	};
	const verificationLinks: string[] = [];
	const auth = betterAuth({
		baseURL,
		secret: "local-security-release-regression-test-secret-only",
		database: memoryAdapter(database),
		advanced: { disableOriginCheck: false, disableCSRFCheck: false },
		emailAndPassword: { enabled: true, autoSignIn: false },
		emailVerification: {
			sendOnSignUp: true,
			sendVerificationEmail: async ({ url }) => {
				verificationLinks.push(url);
			},
		},
		plugins: [organization()],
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

	async function signUp(email: string) {
		const response = await request("/sign-up/email", {
			email,
			password,
			name: "Security test user",
		});
		expect(response.status).toBe(200);
		const user = database.user.find((entry) => entry.email === email);
		expect(user).toBeDefined();
		return user!;
	}

	async function signIn(email: string) {
		const response = await request("/sign-in/email", { email, password });
		expect(response.status).toBe(200);
		const cookie = response.headers
			.getSetCookie()
			.find((value) => value.startsWith("better-auth.session_token="))
			?.split(";")[0];
		expect(cookie).toBeDefined();
		return cookie!;
	}

	return { auth, database, verificationLinks, request, signUp, signIn };
}

describe("authentication security release regressions", () => {
	it("does not verify a new account that reuses a previous account's email", async () => {
		const fixture = createFixture();
		const original = await fixture.signUp("reused@example.com");
		const originalLink = fixture.verificationLinks[0];
		expect(originalLink).toBeDefined();

		original.email = "moved@example.com";
		const replacement = await fixture.signUp("reused@example.com");
		const response = await fixture.auth.handler(new Request(originalLink!));

		expect(response.status).not.toBe(200);
		expect(original.emailVerified).toBe(false);
		expect(replacement.emailVerified).toBe(false);
	});

	it("rejects padded owner invitations from an organization admin", async () => {
		const fixture = createFixture();
		const owner = await fixture.signUp("owner@example.com");
		const admin = await fixture.signUp("admin@example.com");
		owner.emailVerified = true;
		admin.emailVerified = true;
		const ownerCookie = await fixture.signIn("owner@example.com");
		const created = await fixture.request(
			"/organization/create",
			{ name: "Security test organization", slug: "security-test" },
			ownerCookie,
		);
		expect(created.status).toBe(200);
		const organizationId = fixture.database.organization[0]?.id;
		expect(organizationId).toBeDefined();
		fixture.database.member.push({
			id: "test-admin-membership",
			userId: admin.id,
			organizationId,
			role: "admin",
			createdAt: new Date(),
		});
		const adminCookie = await fixture.signIn("admin@example.com");

		const rejected = await fixture.request(
			"/organization/invite-member",
			{ email: "target@example.com", role: "owner ", organizationId },
			adminCookie,
		);
		expect(rejected.status).toBe(403);
		expect(fixture.database.invitation).toHaveLength(0);

		const allowed = await fixture.request(
			"/organization/invite-member",
			{ email: "target@example.com", role: "member", organizationId },
			adminCookie,
		);
		expect(allowed.status).toBe(200);
		expect(fixture.database.invitation).toHaveLength(1);
		expect(fixture.database.invitation[0]?.role).toBe("member");
	});

	it("rejects a lookalike origin before creating an account", async () => {
		const fixture = createFixture();
		const response = await fixture.auth.handler(
			new Request(`${baseURL}/api/auth/sign-up/email`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: "http://localhost:3000.evil.invalid",
				},
				body: JSON.stringify({
					email: "blocked@example.com",
					password,
					name: "Blocked user",
				}),
			}),
		);
		expect(response.status).toBe(403);
		expect(fixture.database.user).toHaveLength(0);
	});
});
