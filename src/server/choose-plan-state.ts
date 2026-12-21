import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { billingConfig } from "@/config/billing.config";
import { auth } from "@/lib/auth";
import { canManageOrganizationBilling } from "@/lib/auth/organization-permissions";
import {
	getOrganizationForHeaders,
	getSessionForHeaders,
} from "@/lib/auth/request";
import { getFreePlan } from "@/lib/billing/plans";
import { getActivePlanForOrganization } from "@/lib/billing/queries";

export const getChoosePlanState = createServerFn({ method: "GET" }).handler(
	async () => {
		if (!billingConfig.enabled || getFreePlan()) {
			return { redirectTo: "/dashboard" as const };
		}
		const headers = getRequest().headers;
		const session = await getSessionForHeaders(headers);
		if (!session) {
			return {
				redirectTo: "/auth/sign-in?redirectTo=/dashboard/choose-plan" as const,
			};
		}
		const organizations = await auth.api.listOrganizations({ headers });
		if (!organizations?.length) {
			return { redirectTo: "/dashboard?reason=no-organization" as const };
		}
		const activeId = session.session.activeOrganizationId;
		if (!activeId) {
			return { redirectTo: "/dashboard?reason=select-organization" as const };
		}
		if (!organizations.some((organization) => organization.id === activeId)) {
			return { redirectTo: "/dashboard?reason=invalid-organization" as const };
		}
		const organization = await getOrganizationForHeaders(activeId, headers);
		const role = organization?.members.find(
			(member) => member.userId === session.user.id,
		)?.role;
		if (!organization || !role) {
			return { redirectTo: "/dashboard?reason=invalid-organization" as const };
		}

		let activePlan = null;
		try {
			activePlan = await getActivePlanForOrganization(activeId);
		} catch {
			// Checkout remains available if the read fails; server-side billing guards still apply.
		}
		if (activePlan) {
			return { redirectTo: "/dashboard/organization" as const };
		}
		return { canManageBilling: canManageOrganizationBilling(role) };
	},
);
