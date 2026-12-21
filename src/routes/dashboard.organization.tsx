import {
	createFileRoute,
	getRouteApi,
	Outlet,
	redirect,
} from "@tanstack/react-router";

import { ActiveOrganizationProvider } from "@/components/active-organization-provider";
import { SidebarLayout } from "@/components/sidebar-layout";
import { UserMenuItems } from "@/components/user/user-menu-items";

import { getOrganizationState } from "../server/organization-state";

const dashboardRoute = getRouteApi("/dashboard");

export const Route = createFileRoute("/dashboard/organization")({
	beforeLoad: async () => {
		const state = await getOrganizationState();
		if (!state) throw redirect({ to: "/dashboard" });
		if (state.needsPlan) throw redirect({ href: "/dashboard/choose-plan" });
		return state;
	},
	component: () => {
		const { organization } = Route.useRouteContext();
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<ActiveOrganizationProvider organization={organization}>
				<SidebarLayout
					defaultOpen={sidebarOpen}
					defaultWidth={sidebarWidth}
					menuItems={<UserMenuItems />}
				>
					<Outlet />
				</SidebarLayout>
			</ActiveOrganizationProvider>
		);
	},
});
