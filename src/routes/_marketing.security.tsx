import { createFileRoute } from "@tanstack/react-router";

import {
	SecurityPage,
	SECURITY_META,
} from "@/components/marketing/pages/secondary-pages";

export const Route = createFileRoute("/_marketing/security")({
	head: () => ({
		meta: [
			{ title: SECURITY_META.en.title },
			{ name: "description", content: SECURITY_META.en.description },
		],
	}),
	component: () => <SecurityPage locale="en" />,
});
