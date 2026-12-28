import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { OrganizationSettingsTabs } from "@/components/organization/organization-settings-tabs";
import { EraseTenantCard } from "@/components/semforge/erase-tenant-card";
import {
	Page,
	PageBody,
	PageBreadcrumb,
	PageHeader,
	PagePrimaryBar,
	PageTitle,
} from "@/components/ui/custom/page";

const organizationRoute = getRouteApi("/dashboard/organization");

export const Route = createFileRoute("/dashboard/organization/settings")({
	head: () => ({ meta: [{ title: "Organisation" }] }),
	component: () => {
		const { organization, permissions } = organizationRoute.useRouteContext();
		return (
			<Page>
				<PageHeader>
					<PagePrimaryBar>
						<PageBreadcrumb
							segments={[
								{ label: "Accueil", href: "/dashboard" },
								{ label: "Organisation" },
							]}
						/>
					</PagePrimaryBar>
				</PageHeader>
				<PageBody>
					<div className="p-4 pb-24 sm:px-6 sm:pt-6">
						<div className="max-w-2xl space-y-4">
							<div className="mb-2">
								<PageTitle>Organisation</PageTitle>
							</div>
							<OrganizationSettingsTabs {...permissions} />
							{permissions.isOwner ? (
								<EraseTenantCard slug={organization.slug} />
							) : null}
						</div>
					</div>
				</PageBody>
			</Page>
		);
	},
});
