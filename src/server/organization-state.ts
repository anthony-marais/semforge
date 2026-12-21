import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import {
	canDeleteOrganization,
	canManageOrganizationMembers,
	canUploadOrganizationLogo,
} from "@/lib/auth/organization-permissions";
import {
	getOrganizationForHeaders,
	getSessionForHeaders,
} from "@/lib/auth/request";
import { shouldRedirectToChoosePlan } from "@/lib/billing/guards";

export const getOrganizationState = createServerFn({ method: "GET" }).handler(
	async () => {
		const headers = getRequest().headers;
		const session = await getSessionForHeaders(headers);
		const organizationId = session?.session.activeOrganizationId;
		if (!organizationId) return null;

		const organization = await getOrganizationForHeaders(
			organizationId,
			headers,
		);
		const role = organization?.members.find(
			(member) => member.userId === session.user.id,
		)?.role;
		if (!organization || !role) return null;

		return {
			organization: {
				id: organization.id,
				name: organization.name,
				slug: organization.slug,
			},
			permissions: {
				isAdmin: canManageOrganizationMembers(role),
				isOwner: canDeleteOrganization(role),
				canUploadLogo: canUploadOrganizationLogo(role),
			},
			needsPlan: await shouldRedirectToChoosePlan(organization.id),
		};
	},
);
