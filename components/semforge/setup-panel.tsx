"use client";

import {
	GitCompareIcon,
	Link2Icon,
	PackageIcon,
	PenLineIcon,
	DatabaseIcon,
} from "lucide-react";

import { DomainsPanel } from "@/components/semforge/domains-panel";
import { PacksPanel } from "@/components/semforge/packs-panel";
import { SourcesPanel } from "@/components/semforge/sources-panel";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

export const SETUP_STEPS = [
	{ id: "sources", label: "Sources", icon: DatabaseIcon },
	{ id: "pack", label: "Pack", icon: PackageIcon },
	{ id: "bind", label: "Bind", icon: Link2Icon },
	{ id: "check", label: "Check", icon: GitCompareIcon },
	{ id: "sign", label: "Sign", icon: PenLineIcon },
] as const;

export type SetupStep = (typeof SETUP_STEPS)[number]["id"];

export function SetupPanel({ initialStep }: { initialStep?: SetupStep }) {
	const context = trpc.semforge.context.useQuery();
	const definition = trpc.semforge.definition.useQuery(
		{ domain: "saas_revenue" },
		{ retry: false },
	);
	const router = useProgressRouter();
	const step = initialStep ?? "sources";

	const goTo = (next: SetupStep) => {
		router.push(`/dashboard/setup?step=${next}`);
	};

	if (context.isPending || definition.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-40" />
			</div>
		);
	}

	if (context.isError || definition.isError) {
		return (
			<p className="text-sm text-muted-foreground">
				Setup could not load the workspace. Retry this page, then open Sources.
			</p>
		);
	}

	if (!context.data?.canIntegrate) {
		return <DomainsPanel section="reader" />;
	}

	const signed = (
		definition.data as { signed?: { version: number } | null } | undefined
	)?.signed;
	const stepIndex = SETUP_STEPS.findIndex((item) => item.id === step);

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				Five steps to publish signed revenue: connect sources, read the pack,
				bind streams, check the draft, then sign.
			</p>
			{signed ? (
				<Card>
					<CardContent className="pt-6 text-sm">
						Already signed, version {signed.version}. A new draft stays private
						until the next signature.
					</CardContent>
				</Card>
			) : null}
			<ol className="flex gap-2 overflow-x-auto pb-1">
				{SETUP_STEPS.map((item, index) => {
					const Icon = item.icon;
					const isActive = item.id === step;
					return (
						<li key={item.id} className="shrink-0">
							<button
								type="button"
								onClick={() => goTo(item.id)}
								aria-current={isActive ? "step" : undefined}
								className={cn(
									"inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm",
									isActive
										? "border-[var(--signal)] bg-primary text-primary-foreground"
										: "border-border bg-background",
								)}
							>
								<Icon className="size-3.5" />
								{index + 1}. {item.label}
							</button>
						</li>
					);
				})}
			</ol>
			{step === "sources" ? <SourcesPanel /> : null}
			{step === "pack" ? <PacksPanel onUsePack={() => goTo("bind")} /> : null}
			{step === "bind" ? <DomainsPanel section="bind" /> : null}
			{step === "check" ? <DomainsPanel section="check" /> : null}
			{step === "sign" ? <DomainsPanel section="sign" /> : null}
			<div className="flex justify-between">
				<button
					type="button"
					className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-sm disabled:opacity-50"
					disabled={stepIndex <= 0}
					onClick={() => {
						const previous = SETUP_STEPS[stepIndex - 1];
						if (previous) goTo(previous.id);
					}}
				>
					Previous step
				</button>
				<button
					type="button"
					className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-sm disabled:opacity-50"
					disabled={stepIndex >= SETUP_STEPS.length - 1}
					onClick={() => {
						const next = SETUP_STEPS[stepIndex + 1];
						if (next) goTo(next.id);
					}}
				>
					Next step
				</button>
			</div>
		</div>
	);
}
