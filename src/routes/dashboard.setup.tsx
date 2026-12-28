import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { SETUP_STEPS, SetupPanel } from "@/components/semforge/setup-panel";

const dashboardRoute = getRouteApi("/dashboard");

const setupSearchSchema = z.object({
	step: z
		.enum(["sources", "ontology", "pack", "bind", "build", "check", "sign"])
		.optional(),
	pack: z.string().optional(),
	domain: z.string().optional(),
});

export const Route = createFileRoute("/dashboard/setup")({
	validateSearch: setupSearchSchema,
	head: () => ({ meta: [{ title: "Parcours" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		const search = Route.useSearch();
		const step = search.step ?? "sources";
		const title =
			SETUP_STEPS.find((item) => item.id === step)?.label ?? "Parcours";
		return (
			<DashboardShell
				title={title}
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
				showContext={false}
				hideTitle
			>
				<SetupPanel initialStep={search.step} initialPack={search.pack} />
			</DashboardShell>
		);
	},
});
