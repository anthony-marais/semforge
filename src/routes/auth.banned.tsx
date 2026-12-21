import { createFileRoute, redirect } from "@tanstack/react-router";

import { BannedCard } from "@/components/auth/banned-card";

import { getBanState } from "../server/auth-state";

export const Route = createFileRoute("/auth/banned")({
	head: () => ({ meta: [{ title: "Account Suspended" }] }),
	loader: async () => {
		const banState = await getBanState();
		if (!banState) throw redirect({ href: "/dashboard" });
		return banState;
	},
	component: () => <BannedCard {...Route.useLoaderData()} />,
});
