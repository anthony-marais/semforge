import { createFileRoute, redirect } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { OnboardingCard } from "@/components/onboarding/onboarding-card";
import Link from "@/components/routing/link";

export const Route = createFileRoute("/dashboard/onboarding")({
	beforeLoad: ({ context }) => {
		if (context.session.user.onboardingComplete) {
			throw redirect({ to: "/dashboard" });
		}
	},
	head: () => ({ meta: [{ title: "Set up your account" }] }),
	component: () => (
		<div className="bg-background text-foreground">
			<main className="isolate min-h-screen overflow-clip">
				<div className="mx-auto flex w-full max-w-md min-w-[320px] flex-col items-center gap-8 px-6 pt-8 pb-24 sm:pt-12 sm:pb-32">
					<Link href="/" className="inline-flex">
						<Logo className="h-10 w-auto" />
					</Link>
					<div className="w-full space-y-8">
						<OnboardingCard />
					</div>
				</div>
			</main>
		</div>
	),
});
