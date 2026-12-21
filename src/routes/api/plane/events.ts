import { createFileRoute } from "@tanstack/react-router";

import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { verifyPlaneEventSignature } from "@/lib/plane/events";
import { handleBuildPublished } from "@/lib/semforge/publish-ops";

export const Route = createFileRoute("/api/plane/events")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				const body = await request.text();
				const signature = request.headers.get("x-semforge-signature");
				if (!verifyPlaneEventSignature(body, signature)) {
					return Response.json({ ok: false }, { status: 401 });
				}
				const payload = JSON.parse(body) as {
					event_id?: string;
					tenant?: string;
					type?: string;
					run_id?: string;
					batch_id?: string;
				};
				if (!payload.event_id || !payload.tenant || !payload.type) {
					return Response.json({ ok: false }, { status: 400 });
				}
				const organization = await prisma.organization.findUnique({
					where: { tenantId: payload.tenant },
					include: { members: { select: { userId: true } } },
				});
				await prisma.planeEvent.upsert({
					where: { eventId: payload.event_id },
					create: {
						eventId: payload.event_id,
						tenantId: payload.tenant,
						type: payload.type,
						payload: body,
						organizationId: organization?.id,
					},
					update: {},
				});
				if (payload.type === "run.failed" && organization) {
					await prisma.notification.createMany({
						data: organization.members.map((member) => ({
							userId: member.userId,
							type: "run.failed",
							title: "A plane run failed",
							message: `Run ${payload.run_id ?? ""} failed for tenant ${payload.tenant}.`,
						})),
					});
					logger.warn(
						{ tenant: payload.tenant, runId: payload.run_id },
						"Plane run failed",
					);
				}
				await prisma.auditEvent.create({
					data: {
						organizationId: organization?.id,
						action: payload.type,
						payload: body,
					},
				});
				if (
					payload.type === "build.published" &&
					organization &&
					payload.batch_id
				) {
					await handleBuildPublished({
						organizationId: organization.id,
						batchId: payload.batch_id,
					});
				}
				return Response.json({ ok: true });
			},
		},
	},
});
