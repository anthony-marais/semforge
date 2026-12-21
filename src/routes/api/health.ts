import { createFileRoute } from "@tanstack/react-router";

import { prisma } from "@/lib/db";

export const Route = createFileRoute("/api/health")({
	server: {
		handlers: {
			GET: async () => {
				let db = false;
				try {
					await prisma.$queryRaw`SELECT 1`;
					db = true;
				} catch {
					db = false;
				}
				return Response.json({
					status: db ? "ok" : "degraded",
					app: "semforge",
					db,
				});
			},
		},
	},
});
