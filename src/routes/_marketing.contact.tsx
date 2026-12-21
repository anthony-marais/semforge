import { createFileRoute, redirect } from "@tanstack/react-router";

import { ContactSection } from "@/components/marketing/sections/contact-section";
import { appConfig } from "@/config/app.config";

export const Route = createFileRoute("/_marketing/contact")({
	beforeLoad: () => {
		if (!appConfig.contact.enabled) throw redirect({ to: "/" });
	},
	head: () => ({
		meta: [
			{ title: "Talk about your MRR" },
			{
				name: "description",
				content: "A 30-minute call about one signed MRR.",
			},
		],
	}),
	component: () => <ContactSection locale="en" />,
});
