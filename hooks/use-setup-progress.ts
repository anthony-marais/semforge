"use client";

import type { SetupStep } from "@/components/semforge/setup-rail";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { trpc } from "@/trpc/client";

type ConnectionRow = {
	last_load_at?: string | null;
	selected_stream_count?: number;
};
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

export function useSetupProgress() {
	const context = trpc.semforge.context.useQuery();
	const domain = useActiveDomain();
	const canIntegrate = Boolean(context.data?.canIntegrate);
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ retry: false },
	);
	const connections = trpc.semforge.connections.useQuery(undefined, {
		enabled: canIntegrate,
		retry: false,
	});
	const ontology = trpc.semforge.ontology.useQuery(undefined, {
		enabled: canIntegrate,
		retry: false,
	});
	const domains = trpc.semforge.domains.useQuery(undefined, { retry: false });
	const identity = trpc.semforge.identity.useQuery(
		{ domain },
		{ enabled: canIntegrate, retry: false },
	);

	const signed = (definition.data as DefinitionRow | undefined)?.signed;
	const hasDraft = Boolean(
		(definition.data as DefinitionRow | undefined)?.draft,
	);
	const connectionRows =
		(connections.data as ConnectionRow[] | undefined) ?? [];
	const discoveredSource = connectionRows.some(
		(row) => (row.selected_stream_count ?? 0) > 0 || Boolean(row.last_load_at),
	);
	const loadedSource = connectionRows.some((row) => Boolean(row.last_load_at));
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
		sources: discoveredSource,
		ontology: ontologyProposed,
		pack: packActivated,
		bind: Boolean(signed) || (hasDraft && loadedSource),
		build: goldDraft || Boolean(signed),
		check: checkDone || Boolean(signed),
		sign: signDone,
	};
	const canLeave: Record<SetupStep, boolean> = {
		sources: discoveredSource,
		ontology: ontologyProposed,
		pack: packActivated,
		bind: Boolean(signed) || (hasDraft && loadedSource),
		build: goldDraft,
		check: goldDraft,
		sign: true,
	};
	const blockedReason: Record<SetupStep, string> = {
		sources: "Découvrez au moins une source avant l’ontologie.",
		ontology: "Proposez le mapping avant de retenir un domaine.",
		pack: "Retenez un domaine avant de lier.",
		bind: hasDraft
			? "Chargez Bronze avant de construire."
			: "Enregistrez un brouillon avant de construire.",
		build: "Construisez un brouillon avant de vérifier.",
		check: "Construisez un brouillon avant de signer.",
		sign: "",
	};

	return {
		context,
		domain,
		definition,
		identity,
		signed,
		hasDraft,
		goldDraft,
		loadedSource,
		unresolvedCount,
		doneByStep,
		canLeave,
		blockedReason,
		isPending: context.isPending || definition.isPending,
		isError: context.isError || definition.isError,
	};
}
