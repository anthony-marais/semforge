import { createFileRoute, notFound } from "@tanstack/react-router";

import { getLegalPageBySlug } from "@/lib/marketing/legal/pages";

import { MarketingLegalPage } from "../components/marketing-legal-page";

export const Route = createFileRoute("/_marketing/legal/$slug")({
	loader: async ({ params }) => {
		const page = await getLegalPageBySlug(params.slug);
		if (!page) throw notFound();
		return page;
	},
	head: ({ loaderData }) => ({
		meta: [{ title: loaderData?.title ?? "Page Not Found" }],
	}),
	component: () => (
		<MarketingLegalPage page={Route.useLoaderData()} locale="en" />
	),
});
