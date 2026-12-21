import { createFileRoute } from "@tanstack/react-router";

import { PlanesPanel } from "@/components/admin/planes-panel";

import { AdminPage } from "../components/admin-page";

export const Route = createFileRoute("/dashboard/admin/planes")({
	head: () => ({ meta: [{ title: "Data planes" }] }),
	component: () => (
		<AdminPage title="Data planes">
			<PlanesPanel />
		</AdminPage>
	),
});
