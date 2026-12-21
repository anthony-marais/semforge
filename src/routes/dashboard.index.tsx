import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { HomePanel } from "@/components/semforge/home-panel";

const dashboardRoute = getRouteApi("/dashboard");

export const Route = createFileRoute("/dashboard/")({
	head: () => ({ meta: [{ title: "Revenue" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<DashboardShell
				title="Revenue"
				kicker="Signed revenue"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<HomePanel />
			</DashboardShell>
		);
	},
});
