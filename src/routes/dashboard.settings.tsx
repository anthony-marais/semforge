import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { DashboardShell } from "@/components/semforge/dashboard-shell";
import { TwoFactorSignHint } from "@/components/semforge/two-factor-sign-hint";
import { AccountSettingsTabs } from "@/components/user/account-settings-tabs";

import { getUserHasPassword } from "../server/dashboard-session";

const dashboardRoute = getRouteApi("/dashboard");

export const Route = createFileRoute("/dashboard/settings")({
	loader: () => getUserHasPassword(),
	head: () => ({ meta: [{ title: "Account" }] }),
	component: () => {
		const { sidebarOpen, sidebarWidth } = dashboardRoute.useRouteContext();
		return (
			<DashboardShell
				title="Settings"
				kicker="Account"
				sidebarOpen={sidebarOpen}
				sidebarWidth={sidebarWidth}
			>
				<TwoFactorSignHint />
				<div className="max-w-2xl">
					<AccountSettingsTabs userHasPassword={Route.useLoaderData()} />
				</div>
			</DashboardShell>
		);
	},
});
