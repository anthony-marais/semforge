import { createFileRoute } from "@tanstack/react-router";

import { handleImageUpload } from "@/lib/storage/upload-handler";

export const Route = createFileRoute("/api/storage/upload")({
	server: {
		handlers: {
			POST: ({ request }) => handleImageUpload(request),
		},
	},
});
