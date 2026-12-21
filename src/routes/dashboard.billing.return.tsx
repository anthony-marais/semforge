import { createFileRoute, useLocation } from "@tanstack/react-router";

import { CheckoutReturn } from "@/components/billing/checkout-return";

export const Route = createFileRoute("/dashboard/billing/return")({
	head: () => ({ meta: [{ title: "Confirming checkout" }] }),
	component: () => {
		const search = new URLSearchParams(
			useLocation({ select: (location) => location.searchStr }),
		);
		return (
			<CheckoutReturn
				sessionId={search.get("session_id") ?? undefined}
				destination={
					search.get("destination") === "credits" ? "credits" : "subscription"
				}
			/>
		);
	},
});
