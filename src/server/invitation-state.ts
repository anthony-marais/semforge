import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { auth } from "@/lib/auth";
import { getInvitationPageErrorKind } from "@/lib/auth/invitation-errors";
import { getValidInvitationId } from "@/lib/auth/redirect";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";

export const getInvitationState = createServerFn({ method: "GET" })
	.validator((invitationId: string) => invitationId)
	.handler(async ({ data: invitationId }) => {
		const id = getValidInvitationId(invitationId);
		if (!id) return { kind: "invalid" as const };

		let invitation;
		try {
			invitation = await auth.api.getInvitation({
				query: { id },
				headers: getRequest().headers,
			});
		} catch (error) {
			const kind = getInvitationPageErrorKind(error);
			if (kind !== "unknown") {
				logger.warn(
					{ invitationId: id, kind },
					"Invitation could not be opened",
				);
				return { kind };
			}
			logger.error({ invitationId: id, error }, "Failed to load invitation");
			throw error;
		}

		const organization = await prisma.organization.findUnique({
			where: { id: invitation.organizationId },
			select: { logo: true },
		});
		if (!organization) return { kind: "organization-unavailable" as const };

		return {
			kind: "valid" as const,
			invitationId: id,
			organizationName: invitation.organizationName,
			expiresAt: invitation.expiresAt,
			logoUrl: organization.logo ?? undefined,
		};
	});
