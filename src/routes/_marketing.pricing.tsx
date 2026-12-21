import { createFileRoute } from "@tanstack/react-router";

import {
	PricingPage,
	PRICING_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/pricing")({
	head: () => ({
		meta: [
			{ title: PRICING_META.en.title },
			{ name: "description", content: PRICING_META.en.description },
		],
	}),
	component: () => <PricingPage locale="en" />,
});
