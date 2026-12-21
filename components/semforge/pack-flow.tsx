"use client";

import {
	DatabaseIcon,
	FileCode2Icon,
	GaugeIcon,
	LayersIcon,
	TableIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const KIND_META: Record<string, { label: string; icon: typeof DatabaseIcon }> =
	{
		staging: { label: "Staging", icon: TableIcon },
		intermediate: { label: "Intermediate", icon: LayersIcon },
		gold: { label: "Gold", icon: DatabaseIcon },
	};

export function PackFlow({
	inputCount,
	models,
	metricCount,
	reportCount,
}: {
	inputCount: number;
	models: Array<{ kind: string }>;
	metricCount: number;
	reportCount: number;
}) {
	const kinds = ["staging", "intermediate", "gold"] as const;
	const counts = Object.fromEntries(
		kinds.map((kind) => [
			kind,
			models.filter((item) => item.kind === kind).length,
		]),
	);

	const stages = [
		{
			key: "inputs",
			label: "Inputs",
			detail: `${inputCount} declared`,
			icon: FileCode2Icon,
		},
		...kinds.map((kind) => ({
			key: kind,
			label: KIND_META[kind]?.label ?? kind,
			detail:
				(counts[kind] ?? 0) === 1 ? "1 model" : `${counts[kind] ?? 0} models`,
			icon: KIND_META[kind]?.icon ?? LayersIcon,
		})),
		{
			key: "metrics",
			label: "Metrics",
			detail: `${metricCount} named`,
			icon: GaugeIcon,
		},
		{
			key: "reports",
			label: "Reports",
			detail: reportCount === 1 ? "1 report" : `${reportCount} reports`,
			icon: FileCode2Icon,
		},
	];

	return (
		<div className="overflow-x-auto rounded-md border border-border p-3">
			<ol className="flex min-w-max items-stretch gap-2">
				{stages.map((stage, index) => {
					const Icon = stage.icon;
					return (
						<li key={stage.key} className="flex items-center gap-2">
							<div className="flex min-w-28 flex-col gap-1 rounded-md border border-border px-3 py-2">
								<span className="flex items-center gap-1.5 text-xs font-medium">
									<Icon className="size-3.5 text-[var(--signal,currentColor)]" />
									{stage.label}
								</span>
								<span className="text-xs text-muted-foreground">
									{stage.detail}
								</span>
							</div>
							{index < stages.length - 1 ? (
								<span
									aria-hidden
									className={cn("text-muted-foreground", "select-none")}
								>
									→
								</span>
							) : null}
						</li>
					);
				})}
			</ol>
			<p className="mt-2 text-xs text-muted-foreground">
				Definition flow only. This fiche never shows a metric amount.
			</p>
		</div>
	);
}
