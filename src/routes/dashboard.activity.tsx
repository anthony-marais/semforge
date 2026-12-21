import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { MonitorPanel } from "@/components/semforge/monitor-panel";

const dashboardRoute = getRouteApi("/dashboard");

export const Route = createFileRoute("/dashboard/activity")({
	head: () => ({ meta: [{ title: "Activity" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<DashboardShell
				title="Activity"
				kicker="Freshness and runs"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<MonitorPanel />
			</DashboardShell>
		);
	},
});
