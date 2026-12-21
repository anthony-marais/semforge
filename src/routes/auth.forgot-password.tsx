import { createFileRoute } from "@tanstack/react-router";

import { ForgotPasswordCard } from "@/components/auth/forgot-password-card";

export const Route = createFileRoute("/auth/forgot-password")({
	head: () => ({ meta: [{ title: "Forgot password" }] }),
	component: ForgotPasswordCard,
});
