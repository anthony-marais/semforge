import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/packs")({
	beforeLoad: () => {
		throw redirect({ href: "/dashboard/setup?step=pack" });
	},
});
