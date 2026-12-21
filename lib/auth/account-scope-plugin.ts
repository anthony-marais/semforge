import type { BetterAuthPlugin } from "better-auth";
import {
	APIError,
	createAuthMiddleware,
	getAuthoritativeSessionFromCtx,
} from "better-auth/api";

import {
	ACCOUNT_CHANGED_MESSAGE,
	EXPECTED_ACCOUNT_HEADER,
	matchesAccountScope,
} from "@/lib/auth/account-scope";

function establishesIdentity(path: string | undefined): boolean {
	return Boolean(
		path &&
		(path.startsWith("/sign-in/") ||
			path.startsWith("/sign-up/") ||
			path.startsWith("/callback/") ||
			path.startsWith("/oauth2/callback/") ||
			path.startsWith("/reset-password") ||
			[
				"/verify-email",
				"/magic-link/verify",
				"/one-tap/callback",
				"/request-password-reset",
				"/send-verification-email",
			].includes(path)),
	);
}

export const accountScope = () =>
	({
		id: "account-scope",
		hooks: {
			before: [
				{
					matcher: (ctx) => !establishesIdentity(ctx.path),
					handler: createAuthMiddleware(async (ctx) => {
						const expected = ctx.getHeader(EXPECTED_ACCOUNT_HEADER);
						if (expected === null || expected === undefined) return;
						const session = await getAuthoritativeSessionFromCtx(ctx);
						let actual = session?.user.id;
						// Session polling should still report expiration as signed out.
						if (!actual && ctx.path === "/get-session") return;
						if (!actual && ctx.path === "/sign-out") {
							// Banned or expired sessions must still be able to sign out, but
							// only if their signed cookie belongs to the document's account.
							const token = await ctx.getSignedCookie(
								ctx.context.authCookies.sessionToken.name,
								ctx.context.secret,
							);
							if (token)
								actual = (await ctx.context.internalAdapter.findSession(token))
									?.user.id;
							if (!actual) return; // Already signed out; no other account can be affected.
						}
						if (!matchesAccountScope(expected, actual)) {
							throw new APIError("CONFLICT", {
								code: "ACTIVE_ACCOUNT_CHANGED",
								message: ACCOUNT_CHANGED_MESSAGE,
							});
						}
					}),
				},
			],
		},
	}) satisfies BetterAuthPlugin;
