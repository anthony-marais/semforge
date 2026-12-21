import { createFileRoute } from "@tanstack/react-router";

import { appConfig } from "@/config/app.config";

export const Route = createFileRoute("/robots.txt")({
	server: {
		handlers: {
			GET: () =>
				new Response(
					`User-agent: *\nAllow: /\nDisallow: /dashboard/\nDisallow: /api/\nDisallow: /auth/\nSitemap: ${appConfig.baseUrl}/sitemap.xml\n`,
					{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
				),
		},
	},
});
