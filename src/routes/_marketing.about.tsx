import { createFileRoute } from "@tanstack/react-router";

import {
	AboutPage,
	ABOUT_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/about")({
	head: () => ({
		meta: [
			{ title: ABOUT_META.en.title },
			{ name: "description", content: ABOUT_META.en.description },
		],
	}),
	component: () => <AboutPage locale="en" />,
});
