import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/notifications/$id")({
	beforeLoad: () => {
		throw redirect({ to: "/dashboard" });
	},
});
