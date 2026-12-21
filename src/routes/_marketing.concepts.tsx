import { createFileRoute } from "@tanstack/react-router";

import {
	ConceptsPage,
	CONCEPTS_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/concepts")({
	head: () => ({
		meta: [
			{ title: CONCEPTS_META.en.title },
			{ name: "description", content: CONCEPTS_META.en.description },
		],
	}),
	component: () => <ConceptsPage locale="en" />,
});
