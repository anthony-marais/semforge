import { createFileRoute } from "@tanstack/react-router";

import {
	DESIGN_META,
	DesignPartnersPage,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/design-partners")({
	head: () => ({
		meta: [
			{ title: DESIGN_META.en.title },
			{ name: "description", content: DESIGN_META.en.description },
		],
	}),
	component: () => <DesignPartnersPage locale="en" />,
});
