import { createFileRoute, redirect } from "@tanstack/react-router";

import { SignUpCard } from "@/components/auth/sign-up-card";
import { authConfig } from "@/config/auth.config";

import { getSignupInvitationEmail } from "../server/signup-invitation";

export const Route = createFileRoute("/auth/sign-up")({
	head: () => ({ meta: [{ title: "Create an account" }] }),
	loader: async ({ location }) => {
		const invitationId = new URLSearchParams(location.searchStr).get(
			"invitationId",
		);
		if (!invitationId) {
			if (!authConfig.enableSignup) throw redirect({ to: "/auth/sign-in" });
			return { prefillEmail: undefined };
		}

		const prefillEmail = await getSignupInvitationEmail({ data: invitationId });
		if (!prefillEmail) throw redirect({ to: "/auth/sign-in" });
		return { prefillEmail };
	},
	component: () => (
		<SignUpCard prefillEmail={Route.useLoaderData().prefillEmail} />
	),
});
