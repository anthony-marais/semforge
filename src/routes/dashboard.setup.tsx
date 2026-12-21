import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { SetupPanel } from "@/components/semforge/setup-panel";

const dashboardRoute = getRouteApi("/dashboard");

const setupSearchSchema = z.object({
	step: z.enum(["sources", "pack", "bind", "check", "sign"]).optional(),
});

export const Route = createFileRoute("/dashboard/setup")({
	validateSearch: setupSearchSchema,
	head: () => ({ meta: [{ title: "Setup" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		const search = Route.useSearch();
		return (
			<DashboardShell
				title="Setup"
				kicker="Connect, bind, sign"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<SetupPanel initialStep={search.step} />
			</DashboardShell>
		);
	},
});
