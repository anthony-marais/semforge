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
	head: () => ({ meta: [{ title: "Organization Settings" }] }),
	component: () => {
		const { organization, permissions } = organizationRoute.useRouteContext();
		return (
			<Page>
				<PageHeader>
					<PagePrimaryBar>
						<PageBreadcrumb
							segments={[
								{ label: "Revenue", href: "/dashboard" },
								{ label: "Organization" },
							]}
						/>
					</PagePrimaryBar>
				</PageHeader>
				<PageBody>
					<div className="p-4 pb-24 sm:px-6 sm:pt-6">
						<div className="max-w-2xl space-y-4">
							<div className="mb-2">
								<PageTitle>Organization</PageTitle>
							</div>
							<div className="rounded-md border border-border p-3 text-sm">
								<p className="font-medium">Roles</p>
								<p className="text-muted-foreground">
									Owner and admin can sign, schedule, and manage members.
									Integrators connect sources and build drafts. Readers see
									signed Revenue, Reports, Assistant, and the signed definition.
								</p>
							</div>
							<div className="rounded-md border border-border p-3 text-sm">
								<p className="font-medium">
									Delete Organization vs Erase tenant
								</p>
								<p className="text-muted-foreground">
									Delete Organization removes the workspace from the control
									plane. Erase tenant keeps the organization and wipes Gold
									schemas on the data plane.
								</p>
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
