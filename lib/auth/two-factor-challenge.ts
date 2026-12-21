import type { BetterAuthPlugin } from "better-auth";
import {
	APIError,
	createAuthEndpoint,
	createAuthMiddleware,
} from "better-auth/api";
import { deleteSessionCookie, expireCookie } from "better-auth/cookies";
import { generateRandomString } from "better-auth/crypto";

import { getSafeRedirectPath } from "@/lib/auth/redirect";

// This name is part of the installed twoFactor plugin's cookie contract.
// HTTP integration tests pin cancellation to the plugin's real challenge.
export const TWO_FACTOR_CHALLENGE_COOKIE = "two_factor";

const CHALLENGE_MAX_AGE = 600;
const SECOND_FACTOR_FREE_SIGN_INS = new Set([
	"/sign-in/social",
	"/sign-in/email-otp",
	"/one-tap/callback",
	"/verify-email",
	"/magic-link/verify",
]);

export function isSecondFactorFreeSignIn(path: string | undefined): boolean {
	return Boolean(
		path &&
		(SECOND_FACTOR_FREE_SIGN_INS.has(path) ||
			path.startsWith("/callback/") ||
			path.startsWith("/oauth2/callback/")),
	);
}

export function twoFactorVerifyLocation(
	location: string,
	baseURL: string,
): string {
	const origin = new URL(baseURL).origin;
	const verify = new URL("/auth/verify", origin);
	try {
		const target = new URL(location, origin);
		if (target.origin === origin) {
			verify.searchParams.set(
				"redirectTo",
				getSafeRedirectPath(`${target.pathname}${target.search}${target.hash}`),
			);
		}
	} catch {
		// Invalid callback destinations never leave the application's origin.
	}
	return verify.toString();
}

// Non-credential sign-ins do not pass through twoFactor's credential hook.
// Passkeys are deliberately excluded: they require PIN/biometric user verification.
const requireSecondFactor = createAuthMiddleware(async (ctx) => {
	const created = ctx.context.newSession;
	if (
		!created ||
		(created.session as { impersonatedBy?: string | null }).impersonatedBy
	)
		return;
	const user = created.user as typeof created.user & {
		twoFactorEnabled?: boolean | null;
	};
	const enabled =
		user.twoFactorEnabled === undefined
			? (
					(await ctx.context.internalAdapter.findUserById(user.id)) as {
						twoFactorEnabled?: boolean | null;
					} | null
				)?.twoFactorEnabled
			: user.twoFactorEnabled;
	if (!enabled) return;
	const carriedToken = await ctx.getSignedCookie(
		ctx.context.authCookies.sessionToken.name,
		ctx.context.secret,
	);
	// Verifying an email while already authenticated is not a new sign-in.
	if (carriedToken === created.session.token) return;

	// Invalidate the provisional full session before issuing a challenge.
	deleteSessionCookie(ctx, true);
	ctx.context.setNewSession(null);
	await ctx.context.internalAdapter.deleteSession(created.session.token);

	const cookie = ctx.context.createAuthCookie(TWO_FACTOR_CHALLENGE_COOKIE, {
		maxAge: CHALLENGE_MAX_AGE,
	});
	const identifier = `2fa-${generateRandomString(20)}`;
	const expiresAt = new Date(Date.now() + CHALLENGE_MAX_AGE * 1000);
	const challenge = await ctx.context.internalAdapter.createVerificationValue({
		value: user.id,
		identifier,
		expiresAt,
	});
	if (!challenge)
		throw new APIError("INTERNAL_SERVER_ERROR", {
			message: "Failed to persist the two-factor challenge.",
		});
	const attempts = await ctx.context.internalAdapter.createVerificationValue({
		value: "0",
		identifier: `2fa-attempts-${identifier}`,
		expiresAt,
	});
	if (!attempts)
		throw new APIError("INTERNAL_SERVER_ERROR", {
			message: "Failed to persist the two-factor challenge.",
		});
	await ctx.setSignedCookie(
		cookie.name,
		identifier,
		ctx.context.secret,
		cookie.attributes,
	);
	const location = ctx.context.responseHeaders?.get("location");
	if (location)
		throw ctx.redirect(twoFactorVerifyLocation(location, ctx.context.baseURL));
	return ctx.json({ twoFactorRedirect: true, twoFactorMethods: ["totp"] });
});

export const twoFactorChallenge = () =>
	({
		id: "two-factor-challenge",
		hooks: {
			after: [
				{
					matcher: (ctx) => isSecondFactorFreeSignIn(ctx.path),
					handler: requireSecondFactor,
				},
			],
		},
		endpoints: {
			getTwoFactorChallenge: createAuthEndpoint(
				"/two-factor/challenge",
				{ method: "GET", requireHeaders: true },
				async (ctx) => {
					const cookie = ctx.context.createAuthCookie(
						TWO_FACTOR_CHALLENGE_COOKIE,
					);
					const identifier = await ctx.getSignedCookie(
						cookie.name,
						ctx.context.secret,
					);
					if (!identifier) return ctx.json({ pending: false });
					const [challenge, attempts] = await Promise.all([
						ctx.context.internalAdapter.findVerificationValue(identifier),
						ctx.context.internalAdapter.findVerificationValue(
							`2fa-attempts-${identifier}`,
						),
					]);
					const now = Date.now();
					return ctx.json({
						pending: Boolean(
							challenge &&
							attempts &&
							new Date(challenge.expiresAt).getTime() > now &&
							new Date(attempts.expiresAt).getTime() > now,
						),
					});
				},
			),
			cancelTwoFactorChallenge: createAuthEndpoint(
				"/two-factor/cancel",
				{ method: "POST", requireHeaders: true },
				async (ctx) => {
					const cookie = ctx.context.createAuthCookie(
						TWO_FACTOR_CHALLENGE_COOKIE,
					);
					const identifier = await ctx.getSignedCookie(
						cookie.name,
						ctx.context.secret,
					);
					if (identifier) {
						await ctx.context.internalAdapter.deleteVerificationByIdentifier(
							identifier,
						);
						await ctx.context.internalAdapter.deleteVerificationByIdentifier(
							`2fa-attempts-${identifier}`,
						);
					}
					expireCookie(ctx, cookie);
					return ctx.json({ cancelled: true });
				},
			),
		},
	}) satisfies BetterAuthPlugin;
