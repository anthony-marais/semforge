import { createFileRoute, redirect } from "@tanstack/react-router";

import { EmailVerificationCard } from "@/components/auth/email-verification-card";
import { EmailVerificationResultCard } from "@/components/auth/email-verification-result-card";
import { authConfig } from "@/config/auth.config";
import {
	getEmailVerificationError,
	getEmailVerificationErrorMessage,
} from "@/lib/auth/email-verification";
import { getSafeRedirectPath } from "@/lib/auth/redirect";

import { hasCurrentSession } from "../server/auth-state";

export const Route = createFileRoute("/auth/verify-email")({
	head: () => ({ meta: [{ title: "Verify email" }] }),
	loader: async ({ location }) => {
		const params = new URLSearchParams(location.searchStr);
		const redirectTo = getSafeRedirectPath(
			params.get("redirectTo"),
			authConfig.redirectAfterSignIn,
		);
		const error = getEmailVerificationError(params.get("error"));
		if (error) {
			return {
				kind: "error" as const,
				redirectTo,
				errorMessage: getEmailVerificationErrorMessage(error),
				showSignUpAgain: error === "USER_NOT_FOUND" && authConfig.enableSignup,
			};
		}

		if (params.get("status") !== "verified") {
			const email = params.get("email");
			if (!email) throw redirect({ to: "/auth/sign-in" });
			return { kind: "pending" as const, redirectTo, email };
		}

		return {
			kind: "verified" as const,
			redirectTo,
			verifiedNow: await hasCurrentSession(),
		};
	},
	component: VerifyEmailPage,
});

function VerifyEmailPage() {
	const state = Route.useLoaderData();
	if (state.kind === "error") {
		return <EmailVerificationCard {...state} />;
	}
	if (state.kind === "pending") {
		return <EmailVerificationCard {...state} showSignUpAgain />;
	}
	return <EmailVerificationResultCard {...state} />;
}
