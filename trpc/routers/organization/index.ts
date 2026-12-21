import { InvitationStatus } from "@prisma/client";
import slugify from "@sindresorhus/slugify";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod/v4";

import { appConfig } from "@/config/app.config";
import { auth } from "@/lib/auth";
import { canManageOrganizationMembers } from "@/lib/auth/organization-permissions";
import { assertUserIsOrgMemberForHeaders } from "@/lib/auth/request";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import {
	createOrganizationSchema,
	getOrganizationByIdSchema,
} from "@/schemas/organization-schemas";
import {
	createTRPCRouter,
	protectedOrganizationProcedure,
	protectedProcedure,
} from "@/trpc/init";
import { organizationAiRouter } from "@/trpc/routers/organization/organization-ai-router";
import { organizationCreditRouter } from "@/trpc/routers/organization/organization-credit-router";
import { organizationLeadRouter } from "@/trpc/routers/organization/organization-lead-router";
import { organizationSubscriptionRouter } from "@/trpc/routers/organization/organization-subscription-router";

async function generateOrganizationSlug(name: string): Promise<string> {
	const baseSlug = slugify(name, {
		lowercase: true,
	});

	let slug = baseSlug;
	let hasAvailableSlug = false;

	for (let i = 0; i < 3; i++) {
		slug = `${baseSlug}-${nanoid(5)}`;

		const existing = await prisma.organization.findFirst({
			where: { slug },
			select: { id: true },
		});

		if (!existing) {
			hasAvailableSlug = true;
			break;
		}
	}

	if (!hasAvailableSlug) {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "No available slug found",
		});
	}

	return slug;
}

export const organizationRouter = createTRPCRouter({
	list: protectedProcedure.query(async ({ ctx }) => {
		const organizations = await prisma.organization.findMany({
			where: { members: { some: { userId: ctx.user.id } } },
			orderBy: { createdAt: "asc" },
			include: { _count: { select: { members: true } } },
		});

		return organizations.map((org) => ({
			...org,
			slug: org.slug ?? "",
			membersCount: org._count.members,
		}));
	}),
	get: protectedProcedure
		.input(getOrganizationByIdSchema)
		.query(async ({ ctx, input }) => {
			// Verify user is a member of this organization (throws if not)
			const { organization } = await assertUserIsOrgMemberForHeaders(
				input.id,
				ctx.user.id,
				ctx.headers,
			);

			return organization;
		}),
	create: protectedProcedure
		.input(createOrganizationSchema)
		.mutation(async ({ ctx, input }) => {
			// Check if organization creation is allowed for non-admin users
			if (
				!appConfig.organizations.allowUserCreation &&
				ctx.user.role !== "admin"
			) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message:
						"Organization creation is disabled. Contact an administrator.",
				});
			}

			const organization = await auth.api.createOrganization({
				headers: ctx.headers,
				body: {
					name: input.name,
					slug: await generateOrganizationSlug(input.name), // Slug is kept for internal reference but not used in URLs
					metadata: input.metadata,
				},
			});

			if (!organization) {
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Failed to create organization",
				});
			}

			try {
				const { openTenant } = await import("@/lib/plane/client");
				await openTenant({
					organizationId: organization.id,
					userId: ctx.user.id,
					role: "owner",
				});
			} catch (error) {
				logger.warn(
					{ organizationId: organization.id, error },
					"Tenant open deferred until plane is reachable",
				);
			}

			return organization;
		}),
	revokeInvitation: protectedOrganizationProcedure
		.input(z.object({ invitationId: z.uuid() }))
		.mutation(async ({ ctx, input }) => {
			if (!canManageOrganizationMembers(ctx.membership.role)) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "You do not have permission to revoke invitations.",
				});
			}

			const invitation = await prisma.invitation.findFirst({
				where: {
					id: input.invitationId,
					organizationId: ctx.organization.id,
					status: InvitationStatus.pending,
				},
				select: { id: true },
			});

			if (!invitation) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "This pending invitation no longer exists.",
				});
			}

			await auth.api.cancelInvitation({
				headers: ctx.headers,
				body: { invitationId: invitation.id },
			});

			return { success: true };
		}),

	// Context-specific sub-routers
	ai: organizationAiRouter,
	credit: organizationCreditRouter,
	lead: organizationLeadRouter,
	subscription: organizationSubscriptionRouter,
});
