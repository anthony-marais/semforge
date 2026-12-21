import { createFileRoute } from "@tanstack/react-router";

import { POST } from "@/lib/ai/chat-handler";

export const Route = createFileRoute("/api/ai/chat")({
	server: {
		handlers: {
			POST: ({ request }) => POST(request),
		},
	},
});
