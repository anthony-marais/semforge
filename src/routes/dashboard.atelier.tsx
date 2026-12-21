import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/atelier")({
	beforeLoad: () => {
		throw redirect({ href: "/dashboard/build?tab=models" });
	},
});
