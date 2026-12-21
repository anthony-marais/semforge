import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_marketing/changelog")({
	beforeLoad: () => {
		throw redirect({ to: "/" });
	},
});
