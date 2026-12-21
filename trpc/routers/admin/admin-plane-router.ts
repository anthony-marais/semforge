import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";

import { prisma } from "@/lib/db";
import { planeRequest } from "@/lib/plane/client";
import { signPlaneJwt } from "@/lib/plane/jwt";
import { createTRPCRouter, protectedAdminProcedure } from "@/trpc/init";

export const adminPlaneRouter = createTRPCRouter({
	list: protectedAdminProcedure.query(async () => {
		const planes = await prisma.dataPlane.findMany({
			orderBy: { slug: "asc" },
			include: {
				organizations: {
					select: {
						id: true,
						name: true,
						tenantId: true,
						tenantStatus: true,
					},
				},
			},
		});
		return planes;
	}),
	audit: protectedAdminProcedure.query(async () => {
		return prisma.auditEvent.findMany({
			orderBy: { createdAt: "desc" },
			take: 100,
		});
	}),
	auditCsv: protectedAdminProcedure.query(async () => {
		const events = await prisma.auditEvent.findMany({
			orderBy: { createdAt: "desc" },
			take: 1000,
		});
		const header = "created_at,action,organization_id,actor_id";
		const lines = events.map((event) =>
			[
				event.createdAt.toISOString(),
				event.action,
				event.organizationId ?? "",
				event.actorId ?? "",
			]
				.map((value) => `"${String(value).replaceAll('"', '""')}"`)
				.join(","),
		);
		return { csv: [header, ...lines].join("\n") };
	}),
	usage: protectedAdminProcedure
		.input(z.object({ tenantId: z.string().min(1) }))
		.query(async ({ ctx, input }) => {
			const organization = await prisma.organization.findUnique({
				where: { tenantId: input.tenantId },
			});
			if (!organization?.tenantId) {
				throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });
			}
			const token = signPlaneJwt({
				tenant: organization.tenantId,
				sub: ctx.user.id,
				role: "admin",
			});
			return planeRequest<
				Array<{
					tenant_id: string;
					day: string;
					runs: number;
					queries: number;
					assistant_questions: number;
				}>
			>(token, "GET", "/v1/usage");
		}),
	supportToken: protectedAdminProcedure
		.input(z.object({ tenantId: z.string().min(1) }))
		.mutation(async ({ ctx, input }) => {
			const organization = await prisma.organization.findUnique({
				where: { tenantId: input.tenantId },
			});
			if (!organization?.tenantId) {
				throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });
			}
			const token = signPlaneJwt({
				tenant: organization.tenantId,
				sub: ctx.user.id,
				role: "admin",
				act: ctx.user.id,
			});
			await prisma.auditEvent.create({
				data: {
					organizationId: organization.id,
					actorId: ctx.user.id,
					action: "support.token",
				},
			});
			return { token, expiresInSeconds: 300, role: "admin" };
		}),
});
