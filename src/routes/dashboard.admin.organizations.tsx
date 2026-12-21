import { createFileRoute } from "@tanstack/react-router";

import { OrganizationsTable } from "@/components/admin/organizations/organizations-table";

import { AdminPage } from "../components/admin-page";

export const Route = createFileRoute("/dashboard/admin/organizations")({
	head: () => ({ meta: [{ title: "Organizations" }] }),
	component: () => (
		<AdminPage title="Organizations">
			<OrganizationsTable />
		</AdminPage>
	),
});
