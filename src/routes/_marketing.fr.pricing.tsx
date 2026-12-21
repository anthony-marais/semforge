import { createFileRoute } from "@tanstack/react-router";

import {
	PricingPage,
	PRICING_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/fr/pricing")({
	head: () => ({
		meta: [
			{ title: PRICING_META.fr.title },
			{ name: "description", content: PRICING_META.fr.description },
		],
	}),
	component: () => <PricingPage locale="fr" />,
});
