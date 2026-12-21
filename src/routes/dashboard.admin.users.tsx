import { createFileRoute } from "@tanstack/react-router";

import { UsersTable } from "@/components/admin/users/users-table";

import { AdminPage } from "../components/admin-page";

export const Route = createFileRoute("/dashboard/admin/users")({
	head: () => ({ meta: [{ title: "Users" }] }),
	component: () => (
		<AdminPage title="Users">
			<UsersTable />
		</AdminPage>
	),
});
