import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { ReportsPanel } from "@/components/semforge/reports-panel";

const dashboardRoute = getRouteApi("/dashboard");

const reportsSearchSchema = z.object({
	from: z.string().optional(),
	to: z.string().optional(),
	domain: z.string().optional(),
});

export const Route = createFileRoute("/dashboard/reports")({
	validateSearch: reportsSearchSchema,
	head: () => ({ meta: [{ title: "Rapports" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		const search = Route.useSearch();
		return (
			<DashboardShell
				title="Rapports"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<ReportsPanel initialFrom={search.from} initialTo={search.to} />
			</DashboardShell>
		);
	},
});
