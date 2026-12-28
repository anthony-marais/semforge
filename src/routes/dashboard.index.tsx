import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { HomePanel } from "@/components/semforge/home-panel";

const dashboardRoute = getRouteApi("/dashboard");

const homeSearchSchema = z.object({
	domain: z.string().optional(),
});

export const Route = createFileRoute("/dashboard/")({
	validateSearch: homeSearchSchema,
	head: () => ({ meta: [{ title: "Accueil" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<DashboardShell
				title="Accueil"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<HomePanel />
			</DashboardShell>
		);
	},
});
