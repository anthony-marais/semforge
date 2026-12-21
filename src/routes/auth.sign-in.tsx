import { createFileRoute } from "@tanstack/react-router";

import { SignInCard } from "@/components/auth/sign-in-card";

export const Route = createFileRoute("/auth/sign-in")({
	head: () => ({ meta: [{ title: "Sign in" }] }),
	component: SignInCard,
});
