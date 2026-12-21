import { createFileRoute } from "@tanstack/react-router";

import {
	ConceptsPage,
	CONCEPTS_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/fr/concepts")({
	head: () => ({
		meta: [
			{ title: CONCEPTS_META.fr.title },
			{ name: "description", content: CONCEPTS_META.fr.description },
		],
	}),
	component: () => <ConceptsPage locale="fr" />,
});
