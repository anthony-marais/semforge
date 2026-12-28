import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BuildPanel } from "@/components/semforge/build-panel";
import { DashboardShell } from "@/components/semforge/dashboard-shell";

const dashboardRoute = getRouteApi("/dashboard");

const buildSearchSchema = z.object({
	tab: z.enum(["models", "dag", "sql", "gold"]).optional(),
	node: z.string().optional(),
	domain: z.string().optional(),
});

export const Route = createFileRoute("/dashboard/build")({
	validateSearch: buildSearchSchema,
	head: () => ({ meta: [{ title: "Atelier" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		const search = Route.useSearch();
		return (
			<DashboardShell
				title="Atelier"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<BuildPanel initialTab={search.tab} initialNode={search.node} />
			</DashboardShell>
		);
	},
});
