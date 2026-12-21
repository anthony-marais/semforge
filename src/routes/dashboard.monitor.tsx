import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/monitor")({
	beforeLoad: () => {
		throw redirect({ href: "/dashboard/activity" });
	},
});
