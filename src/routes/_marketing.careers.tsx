import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_marketing/careers")({
	beforeLoad: () => {
		throw redirect({ to: "/about" });
	},
});
