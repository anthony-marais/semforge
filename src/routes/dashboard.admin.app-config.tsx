import { createFileRoute } from "@tanstack/react-router";

import { AppConfigTable } from "@/components/admin/app-config/app-config-table";

import { AdminPage } from "../components/admin-page";

export const Route = createFileRoute("/dashboard/admin/app-config")({
	head: () => ({ meta: [{ title: "App Config" }] }),
	component: () => (
		<AdminPage title="App Config">
			<AppConfigTable />
		</AdminPage>
	),
});
