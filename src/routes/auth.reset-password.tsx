import { createFileRoute } from "@tanstack/react-router";

import { ResetPasswordCard } from "@/components/auth/reset-password-card";

export const Route = createFileRoute("/auth/reset-password")({
	head: () => ({ meta: [{ title: "Reset your password" }] }),
	component: ResetPasswordCard,
});
