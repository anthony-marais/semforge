import { createFileRoute, redirect } from "@tanstack/react-router";

import { PlanSelection } from "@/components/billing/plan-selection";
import { Logo } from "@/components/logo";
import Link from "@/components/routing/link";
import { ThemeToggle } from "@/components/ui/custom/theme-toggle";
import { appConfig } from "@/config/app.config";

import { getChoosePlanState } from "../server/choose-plan-state";

export const Route = createFileRoute("/dashboard/choose-plan")({
	loader: async () => {
		const state = await getChoosePlanState();
		if ("redirectTo" in state) throw redirect({ href: state.redirectTo });
		return state;
	},
	head: () => ({ meta: [{ title: "Choose your plan" }] }),
	component: () => (
		<main className="min-h-screen bg-neutral-50 px-4 dark:bg-background">
			<div className="mx-auto w-full max-w-5xl py-12">
				<Link className="mx-auto mb-6 block w-fit" href="/">
					<Logo />
				</Link>
				<div className="mb-8 flex flex-col items-center text-center">
					<h1 className="text-2xl font-bold lg:text-3xl">Choose your plan</h1>
					<p className="mt-2 text-sm text-muted-foreground lg:text-base">
						Select a plan to get started with {appConfig.appName}
					</p>
				</div>
				<PlanSelection
					canManageBilling={Route.useLoaderData().canManageBilling}
				/>
			</div>
			<ThemeToggle className="fixed right-2 bottom-2 rounded-full" />
		</main>
	),
});
