import { createFileRoute } from "@tanstack/react-router";

import { HomePage, HOME_META } from "@/components/marketing/pages/home-page";

export const Route = createFileRoute("/_marketing/fr/")({
	head: () => ({
		meta: [
			{ title: HOME_META.fr.title },
			{ name: "description", content: HOME_META.fr.description },
		],
	}),
	component: () => <HomePage locale="fr" />,
});
