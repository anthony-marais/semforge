"use client";

import {
	CheckIcon,
	DatabaseIcon,
	GitCompareIcon,
	Link2Icon,
	LockIcon,
	NetworkIcon,
	PackageIcon,
	PenLineIcon,
} from "lucide-react";

import { DomainsPanel } from "@/components/semforge/domains-panel";
import { OntologyPanel } from "@/components/semforge/ontology-panel";
import { PacksPanel } from "@/components/semforge/packs-panel";
import { SourcesPanel } from "@/components/semforge/sources-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

export const SETUP_STEPS = [
	{ id: "sources", label: "Sources", icon: DatabaseIcon },
	{ id: "ontology", label: "Ontology", icon: NetworkIcon },
	{ id: "pack", label: "Pack", icon: PackageIcon },
	{ id: "bind", label: "Bind", icon: Link2Icon },
	{ id: "check", label: "Check", icon: GitCompareIcon },
	{ id: "sign", label: "Sign", icon: PenLineIcon },
] as const;

export type SetupStep = (typeof SETUP_STEPS)[number]["id"];

type ConnectionRow = { last_load_at?: string | null };
type DomainRow = {
	domain?: string;
	state?: string;
	signed_version?: number | null;
	draft_batch?: string | null;
};
type OntologyRow = { claims?: unknown[] };
type DefinitionRow = {
	signed?: { version: number } | null;
	draft?: { version: number } | null;
};
type IdentityRow = { unresolved?: unknown[] };

function setupHref(step: SetupStep, pack?: string) {
	const params = new URLSearchParams({ step });
	if (pack) params.set("pack", pack);
	return `/dashboard/setup?${params.toString()}`;
}

export function SetupPanel({
	initialStep,
	initialPack,
}: {
	initialStep?: SetupStep;
	initialPack?: string;
}) {
	const context = trpc.semforge.context.useQuery();
	const domain = useActiveDomain();
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ retry: false },
	);
	const connections = trpc.semforge.connections.useQuery(undefined, {
		enabled: Boolean(context.data?.canIntegrate),
		retry: false,
	});
	const ontology = trpc.semforge.ontology.useQuery(undefined, {
		enabled: Boolean(context.data?.canIntegrate),
		retry: false,
	});
	const domains = trpc.semforge.domains.useQuery(undefined, { retry: false });
	const identity = trpc.semforge.identity.useQuery(
		{ domain },
		{ enabled: Boolean(context.data?.canIntegrate), retry: false },
	);
	const router = useProgressRouter();
	const step = initialStep ?? "sources";

	const goTo = (next: SetupStep, pack?: string) => {
		router.push(setupHref(next, pack));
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

	const signed = (definition.data as DefinitionRow | undefined)?.signed;
	const hasDraft = Boolean(
		(definition.data as DefinitionRow | undefined)?.draft,
	);
	const loadedSource = (
		(connections.data as ConnectionRow[] | undefined) ?? []
	).some((row) => Boolean(row.last_load_at));
	const ontologyProposed =
		((ontology.data as OntologyRow | undefined)?.claims ?? []).length > 0;
	const domainRows = (domains.data as DomainRow[] | undefined) ?? [];
	const packActivated = domainRows.some((row) => row.state === "active");
	const goldDraft = Boolean(
		domainRows.find((row) => row.domain === domain)?.draft_batch,
	);
	const unresolvedCount = (
		(identity.data as IdentityRow | undefined)?.unresolved ?? []
	).length;
	const identityReady = identity.isSuccess;
	const checkDone = goldDraft && identityReady && unresolvedCount === 0;
	const signDone = Boolean(signed);

	const doneByStep: Record<SetupStep, boolean> = {
		sources: loadedSource,
		ontology: ontologyProposed,
		pack: packActivated,
		bind: hasDraft,
		check: checkDone,
		sign: signDone,
	};
	const canLeave: Record<SetupStep, boolean> = {
		sources: loadedSource,
		ontology: ontologyProposed,
		pack: packActivated,
		bind: hasDraft,
		check: goldDraft,
		sign: true,
	};
	const blockedReason: Record<SetupStep, string> = {
		sources: "Load at least one source before Ontology.",
		ontology: "Propose the ontology before Pack.",
		pack: "Install a pack before Bind.",
		bind: "Save a draft before Check.",
		check: "Build a draft before Sign.",
		sign: "",
	};

	const stepIndex = SETUP_STEPS.findIndex((item) => item.id === step);
	const nextStep = SETUP_STEPS[stepIndex + 1];
	const previousStep = SETUP_STEPS[stepIndex - 1];
	const canAdvance = canLeave[step];

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				Six steps to publish a signed model: connect sources, read the ontology
				proposal, install a pack, bind streams, check the draft, then sign.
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
					const isDone = doneByStep[item.id];
					const previous = SETUP_STEPS[index - 1];
					const isBlocked = Boolean(previous && !canLeave[previous.id]);
					return (
						<li key={item.id} className="shrink-0">
							<button
								type="button"
								onClick={() => goTo(item.id, initialPack)}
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
									<span className="sr-only">done</span>
								) : isBlocked ? (
									<span className="sr-only">blocked</span>
								) : null}
							</button>
						</li>
					);
				})}
			</ol>
			{step === "sources" ? <SourcesPanel /> : null}
			{step === "ontology" ? (
				<OntologyPanel
					onActivate={(pack) => {
						goTo("pack", pack);
					}}
				/>
			) : null}
			{step === "pack" ? (
				<PacksPanel initialPack={initialPack} onUsePack={() => goTo("bind")} />
			) : null}
			{step === "bind" ? <DomainsPanel section="bind" /> : null}
			{step === "check" ? <DomainsPanel section="check" /> : null}
			{step === "sign" ? <DomainsPanel section="sign" /> : null}
			{!canAdvance && blockedReason[step] ? (
				<p className="text-sm text-muted-foreground">{blockedReason[step]}</p>
			) : null}
			{step === "check" && identity.isError ? (
				<p className="text-sm text-muted-foreground">
					Identities could not be loaded. Check stays open until they can be
					read.
				</p>
			) : null}
			{step === "check" && unresolvedCount > 0 ? (
				<p className="text-sm text-muted-foreground">
					{unresolvedCount} still open{" "}
					{unresolvedCount === 1 ? "identity" : "identities"}. Check stays open
					until they are resolved.
				</p>
			) : null}
			<div className="flex justify-between">
				<Button
					variant="outline"
					disabled={!previousStep}
					onClick={() => {
						if (previousStep) goTo(previousStep.id, initialPack);
					}}
				>
					Previous step
				</Button>
				<Button
					disabled={!nextStep || !canAdvance}
					onClick={() => {
						if (nextStep && canAdvance) goTo(nextStep.id, initialPack);
					}}
				>
					{nextStep ? `Next: ${nextStep.label}` : "Last step"}
				</Button>
			</div>
		</div>
	);
}
