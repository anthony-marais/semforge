import { createFileRoute } from "@tanstack/react-router";

import { HomePage, HOME_META } from "@/components/marketing/pages/home-page";

export const Route = createFileRoute("/_marketing/")({
	head: () => ({
		meta: [
			{ title: HOME_META.en.title },
			{ name: "description", content: HOME_META.en.description },
		],
	}),
	component: () => <HomePage locale="en" />,
});
