import { createFileRoute } from "@tanstack/react-router";

import {
	SaasPage,
	SAAS_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/fr/saas")({
	head: () => ({
		meta: [
			{ title: SAAS_META.fr.title },
			{ name: "description", content: SAAS_META.fr.description },
		],
	}),
	component: () => <SaasPage locale="fr" />,
});
