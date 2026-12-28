"use client";

import {
	CheckIcon,
	DatabaseIcon,
	GitCompareIcon,
	WorkflowIcon,
	Link2Icon,
	LockIcon,
	NetworkIcon,
	PackageIcon,
	PenLineIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

export const SETUP_STEPS = [
	{ id: "sources", label: "Sources", icon: DatabaseIcon },
	{ id: "ontology", label: "Ontologie", icon: NetworkIcon },
	{ id: "pack", label: "Domaine", icon: PackageIcon },
	{ id: "bind", label: "Lier", icon: Link2Icon },
	{ id: "build", label: "Construire", icon: WorkflowIcon },
	{ id: "check", label: "Vérifier", icon: GitCompareIcon },
	{ id: "sign", label: "Signer", icon: PenLineIcon },
] as const;

export type SetupStep = (typeof SETUP_STEPS)[number]["id"];

export function setupHref(step: SetupStep, pack?: string, domain?: string) {
	const params = new URLSearchParams({ step });
	if (pack) params.set("pack", pack);
	if (domain) params.set("domain", domain);
	return `/dashboard/setup?${params.toString()}`;
}

export function SetupRail({
	step,
	doneByStep,
	canLeave,
	onSelect,
}: {
	step: SetupStep;
	doneByStep: Record<SetupStep, boolean>;
	canLeave: Record<SetupStep, boolean>;
	onSelect: (step: SetupStep) => void;
}) {
	return (
		<ol className="flex gap-2 overflow-x-auto pb-1">
			{SETUP_STEPS.map((item, index) => {
				const Icon = item.icon;
				const isActive = item.id === step;
				const isDone = doneByStep[item.id];
				const previous = SETUP_STEPS[index - 1];
				const isBlocked = Boolean(previous && !canLeave[previous.id]);
				return (
					<li key={item.id} className="shrink-0">
						<button
							type="button"
							onClick={() => onSelect(item.id)}
							aria-current={isActive ? "step" : undefined}
							className={cn(
								"inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm",
								isActive
									? "border-[var(--signal)] bg-primary text-primary-foreground"
									: isDone
										? "border-border bg-muted"
										: isBlocked
											? "border-border bg-background text-muted-foreground"
											: "border-border bg-background",
							)}
						>
							{isDone ? (
								<CheckIcon className="size-3.5" />
							) : isBlocked ? (
								<LockIcon className="size-3.5" />
							) : (
								<Icon className="size-3.5" />
							)}
							{index + 1}. {item.label}
							{isDone ? (
								<span className="sr-only">terminé</span>
							) : isBlocked ? (
								<span className="sr-only">bloqué</span>
							) : null}
						</button>
					</li>
				);
			})}
		</ol>
	);
}
