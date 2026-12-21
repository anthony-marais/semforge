import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/catalog")({
	beforeLoad: () => {
		throw redirect({ href: "/dashboard/build?tab=gold" });
	},
});
