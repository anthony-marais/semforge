import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { AssistantPanel } from "@/components/semforge/assistant-panel";
import { DashboardShell } from "@/components/semforge/dashboard-shell";

const dashboardRoute = getRouteApi("/dashboard");

export const Route = createFileRoute("/dashboard/assistant")({
	head: () => ({ meta: [{ title: "Assistant" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<DashboardShell
				title="Assistant"
				kicker="Proof dossier"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<AssistantPanel />
			</DashboardShell>
		);
	},
});
