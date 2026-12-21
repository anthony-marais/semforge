import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { OrganizationInvitationCard } from "@/components/invitations/organization-invitation-card";
import { Logo } from "@/components/logo";
import Link from "@/components/routing/link";
import { ThemeToggle } from "@/components/ui/custom/theme-toggle";

import { InvitationErrorCard } from "../components/invitation-error-card";
import { getInvitationState } from "../server/invitation-state";

const dashboardRoute = getRouteApi("/dashboard");

export const Route = createFileRoute(
	"/dashboard/organization-invitation/$invitationId",
)({
	loader: ({ params }) => getInvitationState({ data: params.invitationId }),
	head: () => ({ meta: [{ title: "Organization Invitation" }] }),
	component: () => {
		const state = Route.useLoaderData();
		const { session } = dashboardRoute.useRouteContext();
		return (
			<div className="font-display-headings bg-marketing-bg text-marketing-fg">
				<main className="isolate min-h-screen overflow-clip">
					<div className="mx-auto flex w-full max-w-md min-w-[320px] flex-col items-center gap-8 px-6 pt-8 pb-24 sm:pt-12 sm:pb-32">
						<Link href="/" className="inline-flex">
							<Logo className="h-10 w-auto" />
						</Link>
						<div className="w-full space-y-8">
							{state.kind === "valid" ? (
								<OrganizationInvitationCard
									invitationId={state.invitationId}
									organizationName={state.organizationName}
									expiresAt={new Date(state.expiresAt)}
									logoUrl={state.logoUrl}
								/>
							) : (
								<InvitationErrorCard
									kind={state.kind}
									currentEmail={session.user.email}
								/>
							)}
						</div>
					</div>
				</main>
				<ThemeToggle className="fixed right-2 bottom-2 rounded-full" />
			</div>
		);
	},
});
