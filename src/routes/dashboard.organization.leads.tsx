import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/organization/leads")({
	beforeLoad: () => {
		throw redirect({ to: "/dashboard" });
	},
});
