import { createFileRoute } from "@tanstack/react-router";

import {
	DESIGN_META,
	DesignPartnersPage,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/fr/design-partners")({
	head: () => ({
		meta: [
			{ title: DESIGN_META.fr.title },
			{ name: "description", content: DESIGN_META.fr.description },
		],
	}),
	component: () => <DesignPartnersPage locale="fr" />,
});
