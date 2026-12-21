import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/sources")({
	beforeLoad: () => {
		throw redirect({ href: "/dashboard/setup?step=sources" });
	},
});
