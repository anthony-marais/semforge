import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { twoFactor } from "better-auth/plugins";

import { EXPECTED_ACCOUNT_HEADER } from "@/lib/auth/account-scope";
import { accountScope } from "@/lib/auth/account-scope-plugin";
import { twoFactorChallenge } from "@/lib/auth/two-factor-challenge";

export const authTestOrigin = "http://localhost:3000";
export const authTestPassword = "Test-only-password-12345!";
export const authTestSecret = "test-only-two-factor-challenge-secret-12345";

export class AuthCookieJar {
	private readonly values = new Map<string, string>();

	store(response: Response): this {
		for (const entry of response.headers.getSetCookie()) {
			const [pair = "", ...attributes] = entry.split(";");
			const index = pair.indexOf("=");
			const name = pair.slice(0, index).trim();
			const value = pair.slice(index + 1);
			if (
				!value ||
				attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute))
			) {
				this.values.delete(name);
			} else {
				this.values.set(name, value);
			}
		}
		return this;
	}

	get cookie(): string {
		return [...this.values]
			.map(([name, value]) => `${name}=${value}`)
			.join("; ");
	}
}

export async function createTwoFactorFixture() {
	const database: Record<string, Record<string, unknown>[]> = {
		user: [],
		account: [],
		session: [],
		verification: [],
		twoFactor: [],
	};
	const auth = betterAuth({
		baseURL: authTestOrigin,
		secret: authTestSecret,
		advanced: { disableCSRFCheck: false, disableOriginCheck: false },
		database: memoryAdapter(database),
		emailAndPassword: { enabled: true },
		emailVerification: { autoSignInAfterVerification: true },
		socialProviders: {
			google: {
				clientId: "test-only-client",
				clientSecret: "test-only-client-secret",
				verifyIdToken: async () => true,
			},
		},
		plugins: [
			accountScope(),
			twoFactor({ skipVerificationOnEnable: true }),
			twoFactorChallenge(),
		],
		rateLimit: { enabled: false },
		logger: { disabled: true },
	});

	async function request(
		path: string,
		body?: object,
		cookie = "",
		origin = authTestOrigin,
		expectedUserId?: string,
	) {
		return auth.handler(
			new Request(`${authTestOrigin}/api/auth${path}`, {
				method: body ? "POST" : "GET",
				headers: {
					"Content-Type": "application/json",
					Origin: origin,
					...(expectedUserId !== undefined
						? { [EXPECTED_ACCOUNT_HEADER]: expectedUserId }
						: {}),
					...(cookie ? { Cookie: cookie } : {}),
				},
				...(body ? { body: JSON.stringify(body) } : {}),
			}),
		);
	}

	const signedUp = await request("/sign-up/email", {
		name: "Two-factor test user",
		email: "owner@example.com",
		password: authTestPassword,
	});
	if (!signedUp.ok) throw new Error("Test account could not be created");
	for (const user of database.user ?? []) user.emailVerified = true;
	const jar = new AuthCookieJar().store(signedUp);
	const enabled = await request(
		"/two-factor/enable",
		{ password: authTestPassword },
		jar.cookie,
	);
	if (!enabled.ok) throw new Error("Test two-factor enrollment failed");
	const { backupCodes } = (await enabled.json()) as { backupCodes: string[] };
	jar.store(enabled);
	await request("/sign-out", {}, jar.cookie);
	const signIn = () =>
		request("/sign-in/email", {
			email: "owner@example.com",
			password: authTestPassword,
		});
	const response = await signIn();
	const challenge = new AuthCookieJar().store(response);
	return { auth, database, request, signIn, challenge, backupCodes };
}
