import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { MonitorPanel } from "@/components/semforge/monitor-panel";

const dashboardRoute = getRouteApi("/dashboard");

const activitySearchSchema = z.object({
	domain: z.string().optional(),
});

export const Route = createFileRoute("/dashboard/activity")({
	validateSearch: activitySearchSchema,
	head: () => ({ meta: [{ title: "Activité" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<DashboardShell
				title="Activité"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<MonitorPanel />
			</DashboardShell>
		);
	},
});
