import "@tanstack/react-start/server-only";
import { TRPCError } from "@trpc/server";
import { isAPIError } from "better-auth/api";

import { auth } from "@/lib/auth";
import { EXPECTED_ACCOUNT_HEADER } from "@/lib/auth/account-scope";
import { logger } from "@/lib/logger";

export function getSessionForHeaders(headers: Headers) {
	// Internal callers apply their own account-scope guard and error contract.
	// Do not let Better Auth's HTTP guard intercept the session lookup first.
	if (headers.has(EXPECTED_ACCOUNT_HEADER)) {
		headers = new Headers(headers);
		headers.delete(EXPECTED_ACCOUNT_HEADER);
	}
	return auth.api.getSession({
		headers,
		query: { disableCookieCache: true },
	});
}

export function getActiveSessionsForHeaders(headers: Headers) {
	return auth.api.listSessions({ headers });
}

export function getUserAccountsForHeaders(headers: Headers) {
	return auth.api.listUserAccounts({ headers });
}

export async function getOrganizationForHeaders(
	organizationId: string,
	headers: Headers,
) {
	try {
		return await auth.api.getFullOrganization({
			query: { organizationId },
			headers,
		});
	} catch (error) {
		// Missing and inaccessible organizations are normal lookup outcomes.
		// Keep unexpected provider and database failures visible.
		if (
			isAPIError(error) &&
			((error.body?.code === "ORGANIZATION_NOT_FOUND" &&
				(error.status === "BAD_REQUEST" || error.status === "NOT_FOUND")) ||
				(error.body?.code === "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION" &&
					error.status === "FORBIDDEN"))
		) {
			return null;
		}

		logger.error({ error, organizationId }, "Failed to get organization");
		throw error;
	}
}

export async function assertUserIsOrgMemberForHeaders(
	organizationId: string,
	userId: string,
	headers: Headers,
) {
	const organization = await getOrganizationForHeaders(organizationId, headers);
	if (!organization) {
		throw new TRPCError({
			code: "NOT_FOUND",
			message: "Organization not found",
		});
	}

	const membership = organization.members.find(
		(member) => member.userId === userId,
	);
	if (!membership) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "Not a member of the organization",
		});
	}

	return { organization, membership };
}
