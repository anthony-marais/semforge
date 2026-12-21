import { createFileRoute } from "@tanstack/react-router";

import { OtpCard } from "@/components/auth/otp-card";

import { getTwoFactorChallenge } from "../server/auth-state";

export const Route = createFileRoute("/auth/verify")({
	head: () => ({ meta: [{ title: "Verify your account" }] }),
	loader: () => getTwoFactorChallenge(),
	staleTime: 0,
	component: () => <OtpCard challenge={Route.useLoaderData().pending} />,
});
