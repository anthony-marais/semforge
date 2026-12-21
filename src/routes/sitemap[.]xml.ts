import { createFileRoute } from "@tanstack/react-router";

import { appConfig } from "@/config/app.config";
import { getAllLegalPages } from "@/lib/marketing/legal/pages";

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async () => {
				const legalPages = await getAllLegalPages();
				const paths = [
					...new Set([
						"/",
						"/fr",
						"/about",
						"/fr/about",
						"/pricing",
						"/fr/pricing",
						"/contact",
						"/fr/contact",
						"/saas",
						"/fr/saas",
						"/security",
						"/fr/security",
						"/concepts",
						"/fr/concepts",
						"/design-partners",
						"/fr/design-partners",
						...legalPages.flatMap((page) =>
							page.path.startsWith("fr/")
								? [`/fr/legal/${page.path.slice(3)}`]
								: [`/legal/${page.path}`],
						),
					]),
				];
				const urls = paths
					.map((path) => `  <url><loc>${appConfig.baseUrl}${path}</loc></url>`)
					.join("\n");
				return new Response(
					`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`,
					{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
				);
			},
		},
	},
});
