import {
	createFileRoute,
	getRouteApi,
	Outlet,
	redirect,
} from "@tanstack/react-router";

import { AdminMenuItems } from "@/components/admin/admin-menu-items";
import { SidebarLayout } from "@/components/sidebar-layout";

const dashboardRoute = getRouteApi("/dashboard");

export const Route = createFileRoute("/dashboard/admin")({
	beforeLoad: ({ context }) => {
		if (context.session.user.role !== "admin") {
			throw redirect({ to: "/dashboard" });
		}
	},
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<SidebarLayout
				defaultOpen={sidebarOpen}
				defaultWidth={sidebarWidth}
				menuItems={<AdminMenuItems />}
			>
				<Outlet />
			</SidebarLayout>
		);
	},
});
