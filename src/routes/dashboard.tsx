import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { getEmailVerificationError } from "@/lib/auth/email-verification";

import { SaaSLayout } from "../components/saas-layout";
import { getDashboardSession } from "../server/dashboard-session";

export const Route = createFileRoute("/dashboard")({
	beforeLoad: async ({ location }) => {
		const search = new URLSearchParams(location.searchStr);
		const verificationError = getEmailVerificationError(search.get("error"));
		if (verificationError) {
			throw redirect({
				href: `/auth/verify-email?error=${encodeURIComponent(verificationError)}&redirectTo=${encodeURIComponent(location.pathname)}`,
			});
		}
		const dashboard = await getDashboardSession();
		if (!dashboard.session) {
			const redirectTo = `${location.pathname}${location.searchStr}`;
			throw redirect({
				href: `/auth/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`,
			});
		}
		const user = dashboard.session.user;
		const banExpired =
			user.banExpires && new Date(user.banExpires) < new Date();
		if (user.banned && !banExpired) {
			throw redirect({ to: "/auth/banned" });
		}
		const bypassOnboarding =
			location.pathname === "/dashboard/onboarding" ||
			location.pathname.startsWith("/dashboard/choose-plan") ||
			location.pathname.startsWith("/dashboard/organization-invitation");
		if (!user.onboardingComplete && !bypassOnboarding) {
			throw redirect({
				href: `/dashboard/onboarding?redirectTo=${encodeURIComponent(location.pathname)}`,
			});
		}
		return { ...dashboard, session: dashboard.session };
	},
	component: () => {
		const { session } = Route.useRouteContext();
		return (
			<SaaSLayout session={session}>
				<Outlet />
			</SaaSLayout>
		);
	},
});
