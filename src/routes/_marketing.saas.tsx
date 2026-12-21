import { createFileRoute } from "@tanstack/react-router";

import {
	SaasPage,
	SAAS_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/saas")({
	head: () => ({
		meta: [
			{ title: SAAS_META.en.title },
			{ name: "description", content: SAAS_META.en.description },
		],
	}),
	component: () => <SaasPage locale="en" />,
});
