import { MemberRole } from "@prisma/client";
import { APIError } from "better-auth/api";

import {
	ACCOUNT_DELETION_BLOCKED_CODE,
	ACCOUNT_DELETION_BLOCKED_MESSAGE,
} from "@/lib/auth/account-deletion-errors";
import { prisma } from "@/lib/db";

export type SoleOwnedOrganization = {
	id: string;
	name: string;
};

export type FindSoleOwnedOrganizations = (
	userId: string,
) => Promise<SoleOwnedOrganization[]>;

export async function findSoleOwnedOrganizations(
	userId: string,
): Promise<SoleOwnedOrganization[]> {
	return prisma.organization.findMany({
		where: {
			AND: [
				{
					members: {
						some: { userId, role: MemberRole.owner },
					},
				},
				{
					members: {
						none: {
							userId: { not: userId },
							role: MemberRole.owner,
						},
					},
				},
			],
		},
		select: { id: true, name: true },
	});
}

export async function assertAccountDeletionAllowedForUser(
	userId: string,
	findOrganizations: FindSoleOwnedOrganizations = findSoleOwnedOrganizations,
): Promise<void> {
	const organizations = await findOrganizations(userId);

	if (organizations.length > 0) {
		throw new APIError("FORBIDDEN", {
			code: ACCOUNT_DELETION_BLOCKED_CODE,
			message: ACCOUNT_DELETION_BLOCKED_MESSAGE,
		});
	}
}
