import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod/v4";

import { AssistantPanel } from "@/components/semforge/assistant-panel";
import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { ExplorerPanel } from "@/components/semforge/explorer-panel";

const dashboardRoute = getRouteApi("/dashboard");

const assistantSearchSchema = z.object({
	domain: z.string().optional(),
});

export const Route = createFileRoute("/dashboard/assistant")({
	validateSearch: assistantSearchSchema,
	head: () => ({ meta: [{ title: "Assistant" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<DashboardShell
				title="Assistant"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<AssistantPanel />
				<ExplorerPanel />
			</DashboardShell>
		);
	},
});
