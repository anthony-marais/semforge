import { createFileRoute } from "@tanstack/react-router";

import { storageConfig } from "@/config/storage.config";
import { getSignedUrl } from "@/lib/storage";

export const Route = createFileRoute("/storage/$")({
	server: {
		handlers: {
			GET: async ({ params }) => {
				const [bucket, ...path] = params._splat?.split("/") ?? [];
				const filePath = path.join("/");
				if (!(bucket && filePath)) {
					return new Response("Invalid path", { status: 400 });
				}
				if (bucket !== storageConfig.bucketNames.images) {
					return new Response("Not found", { status: 404 });
				}

				const signedUrl = await getSignedUrl(filePath, bucket, 60 * 60);
				return new Response(null, {
					status: 302,
					headers: { Location: signedUrl, "Cache-Control": "max-age=3600" },
				});
			},
		},
	},
});
