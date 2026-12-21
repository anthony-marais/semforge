import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AuthLayout } from "../components/auth-layout";
import { hasCurrentSession } from "../server/auth-state";

export const Route = createFileRoute("/auth")({
	beforeLoad: async ({ location }) => {
		if (location.pathname === "/auth") {
			throw redirect({ to: "/auth/sign-in" });
		}

		if (
			["/auth/banned", "/auth/reset-password", "/auth/verify-email"].includes(
				location.pathname,
			)
		) {
			return;
		}

		if (await hasCurrentSession()) {
			const invitationId = new URLSearchParams(location.searchStr).get(
				"invitationId",
			);
			throw redirect({
				href: invitationId
					? `/dashboard/organization-invitation/${encodeURIComponent(invitationId)}`
					: "/dashboard",
			});
		}
	},
	component: () => (
		<AuthLayout>
			<Outlet />
		</AuthLayout>
	),
});
