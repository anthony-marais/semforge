import { createFileRoute } from "@tanstack/react-router";

import { AdminNotifications } from "@/components/admin/notifications/admin-notifications";

import { AdminPage } from "../components/admin-page";

export const Route = createFileRoute("/dashboard/admin/notifications")({
	head: () => ({ meta: [{ title: "Notifications" }] }),
	component: () => (
		<AdminPage title="Notifications">
			<AdminNotifications />
		</AdminPage>
	),
});
