import { createFileRoute, redirect } from "@tanstack/react-router";

import { ContactSection } from "@/components/marketing/sections/contact-section";
import { appConfig } from "@/config/app.config";

export const Route = createFileRoute("/_marketing/fr/contact")({
	beforeLoad: () => {
		if (!appConfig.contact.enabled) throw redirect({ to: "/fr" });
	},
	head: () => ({
		meta: [
			{ title: "Parler de votre projet" },
			{
				name: "description",
				content:
					"Un appel de 30 minutes autour de vos sources et du chiffre à signer.",
			},
		],
	}),
	component: () => <ContactSection locale="fr" />,
});
