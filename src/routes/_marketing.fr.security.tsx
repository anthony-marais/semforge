import { createFileRoute } from "@tanstack/react-router";

import {
	SecurityPage,
	SECURITY_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/fr/security")({
	head: () => ({
		meta: [
			{ title: SECURITY_META.fr.title },
			{ name: "description", content: SECURITY_META.fr.description },
		],
	}),
	component: () => <SecurityPage locale="fr" />,
});
