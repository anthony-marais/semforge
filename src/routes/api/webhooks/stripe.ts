import { createFileRoute } from "@tanstack/react-router";

import { POST } from "@/lib/billing/webhook-handler";

export const Route = createFileRoute("/api/webhooks/stripe")({
	server: {
		handlers: {
			POST: ({ request }) => POST(request),
		},
	},
});
