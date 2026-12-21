import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_marketing/blog/$")({
	beforeLoad: () => {
		throw redirect({ to: "/concepts" });
	},
});
