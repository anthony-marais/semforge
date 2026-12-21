import { createServerFn } from "@tanstack/react-start";

import { getValidInvitationId } from "@/lib/auth/redirect";
import { prisma } from "@/lib/db";

export const getSignupInvitationEmail = createServerFn({ method: "GET" })
	.validator((invitationId: string) => invitationId)
	.handler(async ({ data: invitationId }) => {
		const id = getValidInvitationId(invitationId);
		if (!id) return null;

		const invitation = await prisma.invitation.findUnique({
			where: { id },
			select: { email: true, status: true, expiresAt: true },
		});

		return invitation?.status === "pending" &&
			invitation.expiresAt.getTime() >= Date.now()
			? invitation.email
			: null;
	});
