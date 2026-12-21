import { createFileRoute } from "@tanstack/react-router";

import {
	AboutPage,
	ABOUT_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/fr/about")({
	head: () => ({
		meta: [
			{ title: ABOUT_META.fr.title },
			{ name: "description", content: ABOUT_META.fr.description },
		],
	}),
	component: () => <AboutPage locale="fr" />,
});
