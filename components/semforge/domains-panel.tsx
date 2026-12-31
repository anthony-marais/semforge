"use client";

import NiceModal from "@ebay/nice-modal-react";
import {
	GitCompareIcon,
	LayersIcon,
	Link2Icon,
	PackageIcon,
	PenLineIcon,
	SlidersHorizontalIcon,
	UsersIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmationModal } from "@/components/confirmation-modal";
import Link from "@/components/routing/link";
import { PackMark } from "@/components/semforge/connector-mark";
import { MetricFigure } from "@/components/semforge/metric-figure";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { domainTitle } from "@/lib/semforge/domain";
import { textValue, truncateHash } from "@/lib/semforge/months";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

type Proposal = {
	pack: string;
	version: string;
	score: number;
	inputs: Array<{
		input: string;
		candidates: Array<{
			connection_id: string;
			stream: string;
			columns_map: Record<string, string>;
			method?: string;
			score: number;
		}>;
	}>;
};

type ConnectionDetail = {
	id: string;
	name: string;
	connector: string;
	streams?: Array<{
		stream: string;
		selected?: boolean;
		columns?: Array<{ name: string }>;
	}>;
};

type PackDetail = {
	id: string;
	version: string;
	inputs?: Record<
		string,
		{ required?: boolean; columns: Record<string, { required?: boolean }> }
	>;
	parameters?: Record<string, { default?: unknown; options?: string[] }>;
};

type DefinitionPayload = {
	signed?: {
		version: number;
		pack_version?: string;
		content_hash: string;
		parameters: Record<string, unknown>;
		bindings: Record<string, Binding>;
	} | null;
	draft?: {
		version: number;
		pack_version?: string;
		content_hash: string;
		parameters: Record<string, unknown>;
		bindings: Record<string, Binding>;
	} | null;
	versions?: Array<{ version: number; status: string; content_hash: string }>;
	ossie?: {
		status?: string;
		review?: string;
		datasets?: Array<{ name: string }>;
		metrics?: Array<{
			name: string;
			label?: string;
			review?: string;
			signed_ready?: boolean;
		}>;
	} | null;
};

type Binding = {
	method?: string;
	connection_id?: string;
	stream?: string;
	columns?: Record<string, string>;
	constants?: Record<string, unknown>;
};

type IdentityPair = {
	left_id: string;
	right_id: string;
	relation: string;
	left_name?: string;
	right_name?: string;
};

type Identity = {
	pairs?: IdentityPair[];
	unresolved?: IdentityPair[];
};

type BlastDelta = {
	added?: string[];
	removed?: string[];
	changed?: string[];
};

type OntologyBlastRadius = {
	from_version?: string | null;
	to_version?: string | null;
	changed?: boolean;
	concepts?: BlastDelta;
	relations?: BlastDelta;
	metric_concepts?: BlastDelta;
	data_contract?: BlastDelta;
	rules?: BlastDelta;
	touched?: {
		mapping?: string[];
		data_contract?: string[];
		metrics?: string[];
		dbt_models?: string[];
		canonical?: string[];
		agents?: string[];
		glossary?: string[];
	};
};

type Diff = {
	parameters_changed?: boolean;
	bindings_changed?: boolean;
	pack_draft?: boolean;
	has_draft?: boolean;
	period?: string;
	ontology_blast_radius?: OntologyBlastRadius;
	figures?: {
		draft?: {
			rows?: Array<{ value: string }>;
			citation?: { version: string };
		} | null;
		live?: {
			rows?: Array<{ value: string }>;
			citation?: { version: string };
		} | null;
	};
};

const STEPS = [
	{ label: "Domaine", icon: PackageIcon },
	{ label: "Liaisons", icon: Link2Icon },
	{ label: "Paramètres", icon: SlidersHorizontalIcon },
	{ label: "Comparer", icon: GitCompareIcon },
	{ label: "Identités", icon: UsersIcon },
	{ label: "Signer", icon: PenLineIcon },
] as const;

const PAGE_SIZE = 12;

const RELATION_LABELS = {
	same: "Même identité",
	narrower: "Plus étroit",
	unresolved: "Encore ouvert",
} as const;

const COLUMN_LABELS: Record<string, string> = {
	account_id: "Identifiant de compte",
	month: "Mois",
	is_active: "Indicateur actif",
	seats: "Sièges",
	unit_price_cents: "Prix unitaire (centimes)",
	billing_interval: "Intervalle de facturation",
	currency: "Devise",
	discount_rate: "Taux de remise",
	is_trial: "Indicateur d’essai",
	is_paused: "Indicateur de pause",
	billing_anchor_month: "Mois d’ancrage",
	plan_id: "Identifiant de plan",
	name: "Nom",
};

function displayPreviewValue(value: unknown): string {
	const text = textValue(value);
	if (/^[a-f0-9]{32,}$/i.test(text) || text.startsWith("sha256:")) {
		return "haché";
	}
	return text;
}

export type DomainsSection = "bind" | "check" | "sign" | "reader";

function blastItems(delta: BlastDelta | undefined): string[] {
	return [
		...(delta?.added ?? []).map((item) => `+ ${item}`),
		...(delta?.removed ?? []).map((item) => `− ${item}`),
		...(delta?.changed ?? []).map((item) => `~ ${item}`),
	];
}

function OntologyBlastRadiusList({
	blast,
}: {
	blast: OntologyBlastRadius | undefined;
}) {
	if (!blast) {
		return null;
	}

	const rows = [
		{ label: "Concepts", items: blastItems(blast.concepts) },
		{ label: "Relations", items: blastItems(blast.relations) },
		{ label: "Concepts de métrique", items: blastItems(blast.metric_concepts) },
		{ label: "Contrat de données", items: blastItems(blast.data_contract) },
		{ label: "Règles", items: blastItems(blast.rules) },
		{ label: "Mapping", items: blast.touched?.mapping ?? [] },
		{ label: "Métriques", items: blast.touched?.metrics ?? [] },
		{ label: "Modèles dbt", items: blast.touched?.dbt_models ?? [] },
		{ label: "Canonique", items: blast.touched?.canonical ?? [] },
		{ label: "Agents", items: blast.touched?.agents ?? [] },
		{ label: "Glossaire", items: blast.touched?.glossary ?? [] },
	].filter((row) => row.items.length > 0);

	return (
		<div className="space-y-2 rounded-md border border-border p-3">
			<p className="font-medium">Blast radius d’ontologie</p>
			<p className="text-muted-foreground">
				{`${blast.from_version ?? "—"} → ${blast.to_version ?? "—"}. Cette liste ne publie rien.`}
			</p>
			{!blast.changed ? (
				<p className="text-muted-foreground">
					Ontologie identique entre le live et le brouillon.
				</p>
			) : null}
			{blast.changed && rows.length === 0 ? (
				<p className="text-muted-foreground">
					L’ontologie a changé. Aucun objet lié n’est listé.
				</p>
			) : null}
			{blast.changed && rows.length > 0 ? (
				<div className="space-y-2">
					{rows.map((row) => (
						<div key={row.label} className="space-y-1">
							<p className="font-medium">{row.label}</p>
							{row.items.map((item) => (
								<p
									key={`${row.label}:${item}`}
									className="text-muted-foreground"
								>
									{item}
								</p>
							))}
						</div>
					))}
				</div>
			) : null}
		</div>
	);
}

export function DomainsPanel({
	section,
}: {
	section?: DomainsSection;
} = {}) {
	const utils = trpc.useUtils();
	const context = trpc.semforge.context.useQuery();
	const canIntegrate = Boolean(context.data?.canIntegrate);
	const proposals = trpc.semforge.proposals.useQuery(undefined, {
		enabled: canIntegrate,
		retry: false,
	});
	const connections = trpc.semforge.connections.useQuery(undefined, {
		enabled: canIntegrate,
	});
	const domain = useActiveDomain();
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ enabled: Boolean(domain), retry: false },
	);
	const definitionPayload = definition.data as DefinitionPayload | undefined;
	const packVersion =
		definitionPayload?.draft?.pack_version ??
		definitionPayload?.signed?.pack_version ??
		"1.0.0";
	const pack = trpc.semforge.pack.useQuery({
		id: domain,
		version: packVersion,
	});
	const diff = trpc.semforge.diff.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const identity = trpc.semforge.identity.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const health = trpc.semforge.domainHealth.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const compare = trpc.semforge.compareBuilds.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const [previewKey, setPreviewKey] = useState<string | null>(null);
	const previewConnectionId = previewKey?.split(":")[0] ?? "";
	const previewStream = previewKey?.split(":").slice(1).join(":") ?? "";
	const streamPreview = trpc.semforge.preview.useQuery(
		{ id: previewConnectionId, stream: previewStream },
		{
			enabled: canIntegrate && Boolean(previewConnectionId && previewStream),
			retry: false,
		},
	);
	const activate = trpc.semforge.activateDomain.useMutation();
	const save = trpc.semforge.saveDefinition.useMutation();
	const buildDraft = trpc.semforge.buildDraft.useMutation({
		onSuccess: async () => {
			await utils.semforge.diff.invalidate();
			await utils.semforge.identity.invalidate();
			await utils.semforge.definition.invalidate();
			toast.success("Brouillon construit.");
		},
		onError: (error) => toast.error(error.message),
	});
	const sign = trpc.semforge.sign.useMutation({
		onSuccess: async () => {
			await utils.semforge.definition.invalidate();
			await utils.semforge.domains.invalidate();
			await utils.semforge.diff.invalidate();
			await utils.semforge.identity.invalidate();
			toast.success("Domaine signé.");
		},
		onError: (error) => toast.error(error.message),
	});
	const rollback = trpc.semforge.rollback.useMutation({
		onSuccess: async () => {
			await utils.semforge.definition.invalidate();
			await utils.semforge.diff.invalidate();
			toast.success("Retour au lot signé précédent.");
		},
		onError: (error) => toast.error(error.message),
	});
	const saveIdentity = trpc.semforge.saveIdentity.useMutation({
		onSuccess: async () => {
			await utils.semforge.identity.invalidate();
			toast.success("Identité mise à jour.");
		},
		onError: (error) => toast.error(error.message),
	});
	const proposal = (proposals.data as Proposal[] | undefined)?.[0];
	const packDetail = pack.data as PackDetail | undefined;
	const definitionData = definitionPayload;
	const [packId, setPackId] = useState(domain);
	const [bindingsDraft, setBindingsDraft] = useState<Record<
		string,
		Binding
	> | null>(null);
	const [streamColumns, setStreamColumns] = useState<
		Record<string, Array<{ name: string }>>
	>({});
	const [step, setStep] = useState(0);
	const [identityPage, setIdentityPage] = useState(0);
	const [identityQuery, setIdentityQuery] = useState("");
	const [identityFilter, setIdentityFilter] = useState<"all" | "missing">(
		"all",
	);
	const proposalBindings = useMemo(() => {
		const next: Record<string, Binding> = {};
		for (const input of proposal?.inputs ?? []) {
			const candidate = input.candidates[0];
			if (!candidate) continue;
			next[input.input] = {
				method: candidate.method ?? "table",
				connection_id: candidate.connection_id,
				stream: candidate.stream,
				columns: candidate.columns_map,
				constants:
					input.input === "subscription_month"
						? { annual_billed_months: 10 }
						: undefined,
			};
		}
		return next;
	}, [proposal]);

	const currentDefinition = definitionData?.draft ?? definitionData?.signed;
	const bindings =
		bindingsDraft ??
		(currentDefinition?.bindings &&
		Object.keys(currentDefinition.bindings).length > 0
			? currentDefinition.bindings
			: proposalBindings);
	const setBindings = (
		updater:
			| Record<string, Binding>
			| ((current: Record<string, Binding>) => Record<string, Binding>),
	) => {
		setBindingsDraft((current) => {
			const base = current ?? bindings;
			return typeof updater === "function" ? updater(base) : updater;
		});
	};
	const parameters = currentDefinition?.parameters ?? {};
	const activePackId =
		proposal?.pack && packId === domain ? proposal.pack : packId;

	useEffect(() => {
		if (!canIntegrate) return;
		const ids = (connections.data as Array<{ id: string }> | undefined) ?? [];
		void Promise.all(
			ids.map((item) => utils.semforge.readConnection.fetch({ id: item.id })),
		).then((rows) => {
			const map: Record<string, Array<{ name: string }>> = {};
			for (const row of rows as ConnectionDetail[]) {
				for (const stream of row.streams ?? []) {
					map[`${row.id}:${stream.stream}`] = stream.columns ?? [];
				}
			}
			setStreamColumns(map);
		});
	}, [canIntegrate, connections.data, utils.semforge.readConnection]);

	const streamOptions = useMemo(() => {
		const names = new Map(
			(
				(connections.data as Array<{ id: string; name: string }> | undefined) ??
				[]
			).map((row) => [row.id, row.name]),
		);
		const boundConnections = new Set(
			Object.values(bindings)
				.map((binding) => binding.connection_id)
				.filter((item): item is string => Boolean(item)),
		);
		const options: Array<{
			connection_id: string;
			stream: string;
			label: string;
		}> = [];
		for (const [key, columns] of Object.entries(streamColumns)) {
			const [connectionId, ...rest] = key.split(":");
			const stream = rest.join(":");
			if (!connectionId) continue;
			if (boundConnections.size > 0 && !boundConnections.has(connectionId)) {
				continue;
			}
			const connectionName = names.get(connectionId) ?? connectionId;
			const columnLabel =
				columns.length === 1 ? "1 colonne" : `${columns.length} colonnes`;
			options.push({
				connection_id: connectionId,
				stream,
				label: `${connectionName} · ${stream} (${columnLabel})`,
			});
		}
		return options;
	}, [bindings, connections.data, streamColumns]);

	const diffData = diff.data as Diff | undefined;

	if (context.isPending || definition.isPending || pack.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-40" />
			</div>
		);
	}

	if (!canIntegrate || section === "reader") {
		const signed = definitionData?.signed;
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<LayersIcon className="size-4" />
						Définition signée
					</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					<p>
						{signed
							? `${domainTitle(domain, "fr")} version signée ${signed.version}`
							: "Aucune définition signée pour l’instant."}
					</p>
					{signed?.pack_version ? (
						<Badge variant="outline">modèle {signed.pack_version}</Badge>
					) : null}
					<p className="text-muted-foreground">
						Hash {truncateHash(signed?.content_hash, 16)}
					</p>
				</CardContent>
			</Card>
		);
	}

	const showStep = (index: number) => {
		if (!section) return step === index;
		if (section === "bind") return index === 1 || index === 2;
		if (section === "check") return index === 3 || index === 4;
		if (section === "sign") return index === 5;
		return false;
	};

	const saveBindings = async () => {
		try {
			await activate.mutateAsync({ domain: activePackId });
			await save.mutateAsync({
				domain: activePackId,
				bindings,
				parameters,
				packVersion:
					definitionData?.draft?.pack_version ??
					definitionData?.signed?.pack_version,
			});
			await utils.semforge.definition.invalidate();
			toast.success("Définition brouillon enregistrée.");
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "L’enregistrement a échoué",
			);
		}
	};

	const identityData = identity.data as Identity | undefined;
	const identityPairs = identityData?.pairs ?? identityData?.unresolved ?? [];
	const unresolved = identityPairs.filter(
		(pair) => pair.relation === "unresolved",
	);
	const decided = identityPairs.filter(
		(pair) => pair.relation !== "unresolved",
	);
	const filteredUnresolved = identityPairs.filter((pair) => {
		if (identityFilter === "missing" && pair.right_id) return false;
		const haystack = [
			pair.left_name,
			pair.left_id,
			pair.right_name,
			pair.right_id,
			pair.relation,
		]
			.filter(Boolean)
			.join(" ")
			.toLowerCase();
		return haystack.includes(identityQuery.trim().toLowerCase());
	});
	const pageCount = Math.max(
		1,
		Math.ceil(filteredUnresolved.length / PAGE_SIZE),
	);
	const pageItems = filteredUnresolved.slice(
		identityPage * PAGE_SIZE,
		identityPage * PAGE_SIZE + PAGE_SIZE,
	);
	const healthData = health.data as
		| { status?: string; drift?: { ok?: boolean } }
		| undefined;
	const compareData = compare.data as
		| { same_fingerprint?: boolean }
		| undefined;
	const previewRows = ((
		streamPreview.data as { rows?: Array<Record<string, unknown>> } | undefined
	)?.rows ?? []) as Array<Record<string, unknown>>;
	const signedFigure = diffData?.figures?.live;
	const draftFigure = diffData?.figures?.draft;
	const hasDraft = Boolean(definitionData?.draft);
	const signedNoDraft = Boolean(definitionData?.signed) && !hasDraft;
	const needsTwoFactor = Boolean(context.data?.requiresTwoFactorToSign);
	const inputNames = Object.keys(packDetail?.inputs ?? {});
	const boundCount = inputNames.filter((name) => {
		const binding = bindings[name];
		return Boolean(binding?.connection_id && binding?.stream);
	}).length;

	const copyHash = async (value?: string) => {
		if (!value) return;
		await navigator.clipboard.writeText(value);
		toast.success("Empreinte copiée.");
	};

	const confirmSign = () => {
		if (!definitionData?.draft?.content_hash) return;
		void NiceModal.show(ConfirmationModal, {
			title: "Signer ce brouillon ?",
			message: "La signature publie le brouillon actuel comme lot Gold live.",
			confirmLabel: "Signer",
			onConfirm: async () => {
				await sign.mutateAsync({
					domain: domain,
					contentHash: definitionData.draft!.content_hash,
				});
			},
		});
	};

	const confirmRollback = () => {
		void NiceModal.show(ConfirmationModal, {
			title: "Revenir au lot signé précédent ?",
			message: "Le schéma signé précédent redevient live.",
			confirmLabel: "Revenir",
			destructive: true,
			onConfirm: async () => {
				await rollback.mutateAsync({ domain: domain });
			},
		});
	};

	return (
		<div className="space-y-4">
			{section ? null : (
				<p className="text-sm text-muted-foreground">
					Un domaine retenu pour ce tenant : liaisons, paramètres, brouillon
					contre live, identités, puis signature.
				</p>
			)}
			<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<PackMark id={domain} size="sm" />
						<div>
							<p className="text-xs text-muted-foreground">Domaine</p>
							<p className="font-medium">
								{domainTitle(domain, "fr")} {packVersion}
							</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<LayersIcon className="mt-0.5 size-4" />
						<div>
							<p className="text-xs text-muted-foreground">Live / brouillon</p>
							<p className="font-medium">
								{definitionData?.signed
									? `signé v${definitionData.signed.version}`
									: "non signé"}
								{hasDraft ? " · brouillon ouvert" : ""}
							</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<Link2Icon className="mt-0.5 size-4" />
						<div>
							<p className="text-xs text-muted-foreground">Liaisons</p>
							<p className="font-medium">
								{boundCount}/{inputNames.length || 0} entrées
							</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<UsersIcon className="mt-0.5 size-4" />
						<div>
							<p className="text-xs text-muted-foreground">Identités</p>
							<p className="font-medium">{unresolved.length} encore ouvertes</p>
						</div>
					</CardContent>
				</Card>
			</div>
			{section ? null : (
				<ol className="flex flex-wrap gap-2">
					{STEPS.map((item, index) => {
						const Icon = item.icon;
						const isActive = step === index;
						return (
							<li key={item.label}>
								<button
									type="button"
									onClick={() => setStep(index)}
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
			)}
			{signedNoDraft ? (
				<Card>
					<CardContent className="pt-6 text-sm">
						Signé, aucun brouillon en attente. Version{" "}
						{definitionData?.signed?.version}.
					</CardContent>
				</Card>
			) : null}
			{section === "check" || !section ? (
				<Card>
					<CardHeader>
						<CardTitle>Brouillon Ossie</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						<p className="text-muted-foreground">
							Les métriques génériques restent un brouillon. Une formule métier
							n’entre au catalogue qu’après relecture. Un lecteur ne lit pas ce
							brouillon.
						</p>
						<p>
							Statut{" "}
							{definitionData?.ossie?.status ??
								(definitionData?.ossie ? "présent" : "absent")}{" "}
							· revue {definitionData?.ossie?.review ?? "aucune"}
						</p>
						<p>
							Datasets :{" "}
							{(definitionData?.ossie?.datasets ?? [])
								.map((item) => item.name)
								.join(", ") || "aucun"}
						</p>
						{(definitionData?.ossie?.metrics ?? []).map((metric) => (
							<p key={metric.name}>
								{metric.label || metric.name}
								{metric.signed_ready === false ? " · brouillon" : ""}
							</p>
						))}
					</CardContent>
				</Card>
			) : null}
			{showStep(0) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<PackageIcon className="size-4" />
							1. Domaine retenu
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						<p>
							Retenez un domaine Discovery, puis liez ses streams. Rien n’est
							publié sans signature.
						</p>
						{proposal ? (
							<div className="flex flex-wrap items-center gap-2">
								<Badge variant="outline">score {proposal.score}</Badge>
								<Badge variant="outline">
									{proposal.inputs.length} input candidates
								</Badge>
							</div>
						) : (
							<p className="text-muted-foreground">
								Pas encore de proposition. Connectez d’abord les sources.
							</p>
						)}
						<label className="space-y-1" htmlFor="pack-id">
							<span>Domaine</span>
							<select
								id="pack-id"
								className="block w-full rounded-md border border-border bg-background px-2 py-1"
								value={activePackId}
								onChange={(event) => setPackId(event.target.value)}
							>
								<option value={proposal?.pack ?? domain}>
									{proposal
										? `${proposal.pack} ${proposal.version} · score ${proposal.score}`
										: domain}
								</option>
							</select>
						</label>
					</CardContent>
				</Card>
			) : null}
			{showStep(1) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<Link2Icon className="size-4" />
							Lier les streams découverts
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="h-1.5 overflow-hidden rounded-full border border-border">
							<div
								className="h-full bg-[var(--signal)]"
								style={{
									width: `${
										inputNames.length === 0
											? 0
											: Math.round((boundCount / inputNames.length) * 100)
									}%`,
								}}
							/>
						</div>
						<p className="text-xs text-muted-foreground">
							{boundCount} sur {inputNames.length} entrées ont un stream.
						</p>
						{Object.entries(packDetail?.inputs ?? {}).map(
							([inputName, spec]) => {
								const binding = bindings[inputName] ?? {};
								const columns =
									streamColumns[`${binding.connection_id}:${binding.stream}`] ??
									[];
								const isBound = Boolean(
									binding.connection_id && binding.stream,
								);
								return (
									<div
										key={inputName}
										className="space-y-2 rounded-md border border-border p-3"
									>
										<div className="flex flex-wrap items-center gap-2">
											<p className="text-sm font-medium">{inputName}</p>
											<Badge variant={spec.required ? "default" : "outline"}>
												{spec.required ? "requis" : "optionnel"}
											</Badge>
											<Badge variant={isBound ? "secondary" : "outline"}>
												{isBound ? "lié" : "non lié"}
											</Badge>
										</div>
										<select
											className="block w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
											value={`${binding.connection_id ?? ""}:${binding.stream ?? ""}`}
											onChange={(event) => {
												const [connectionId, ...rest] =
													event.target.value.split(":");
												const stream = rest.join(":");
												setBindings((current) => ({
													...current,
													[inputName]: {
														...current[inputName],
														connection_id: connectionId,
														stream,
														method: "table",
														columns: current[inputName]?.columns ?? {},
													},
												}));
											}}
										>
											<option value=":">Choisir un stream</option>
											{streamOptions.map((option) => (
												<option
													key={`${option.connection_id}:${option.stream}`}
													value={`${option.connection_id}:${option.stream}`}
												>
													{option.label}
												</option>
											))}
										</select>
										{isBound ? (
											<Button
												size="sm"
												variant="outline"
												onClick={() =>
													setPreviewKey(
														`${binding.connection_id}:${binding.stream}`,
													)
												}
											>
												Aperçu de 5 lignes
											</Button>
										) : null}
										{previewKey ===
											`${binding.connection_id}:${binding.stream}` &&
										previewRows.length > 0 ? (
											<div className="overflow-auto rounded-md border border-border">
												<Table>
													<TableHeader>
														<TableRow>
															{Object.keys(previewRows[0] ?? {}).map(
																(column) => (
																	<TableHead key={column}>{column}</TableHead>
																),
															)}
														</TableRow>
													</TableHeader>
													<TableBody>
														{previewRows.slice(0, 5).map((row, index) => (
															<TableRow key={index}>
																{Object.keys(previewRows[0] ?? {}).map(
																	(column) => (
																		<TableCell key={column}>
																			{displayPreviewValue(row[column])}
																		</TableCell>
																	),
																)}
															</TableRow>
														))}
													</TableBody>
												</Table>
											</div>
										) : null}
										{Object.keys(spec.columns).map((canon) => {
											const mapped = Boolean(binding.columns?.[canon]);
											return (
												<label
													key={canon}
													className={cn(
														"flex items-center gap-2 rounded-md text-sm",
														mapped ? "" : "bg-muted/40 p-1",
													)}
												>
													<span className="w-44">
														{COLUMN_LABELS[canon] ?? canon}
														<span className="ml-1 text-xs text-muted-foreground">
															{canon}
														</span>
													</span>
													<select
														className="flex-1 rounded-md border border-border bg-background px-2 py-1"
														value={binding.columns?.[canon] ?? ""}
														onChange={(event) =>
															setBindings((current) => ({
																...current,
																[inputName]: {
																	...current[inputName],
																	columns: {
																		...(current[inputName]?.columns ?? {}),
																		[canon]: event.target.value,
																	},
																},
															}))
														}
													>
														<option value="">Non mappé</option>
														{columns.map((column) => (
															<option key={column.name} value={column.name}>
																{column.name}
															</option>
														))}
													</select>
												</label>
											);
										})}
									</div>
								);
							},
						)}
					</CardContent>
				</Card>
			) : null}
			{showStep(2) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<SlidersHorizontalIcon className="size-4" />
							Paramètres
						</CardTitle>
					</CardHeader>
					<CardContent className="grid gap-3 md:grid-cols-2">
						<p className="text-sm text-muted-foreground md:col-span-2">
							Ce domaine n’a pas de paramètres figés. Enregistrez le brouillon,
							puis construisez.
						</p>
					</CardContent>
				</Card>
			) : null}
			{showStep(3) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<GitCompareIcon className="size-4" />
							Brouillon contre live
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						{hasDraft ? (
							<>
								<p className="text-muted-foreground">
									La comparaison lit le lot entier du modèle tenant.
								</p>
								<div className="flex flex-wrap gap-1.5">
									<Badge
										variant={
											diffData?.parameters_changed ? "default" : "outline"
										}
									>
										paramètres{" "}
										{diffData?.parameters_changed ? "modifiés" : "identiques"}
									</Badge>
									<Badge
										variant={diffData?.bindings_changed ? "default" : "outline"}
									>
										liaisons{" "}
										{diffData?.bindings_changed ? "modifiées" : "identiques"}
									</Badge>
									<Badge variant={diffData?.pack_draft ? "default" : "outline"}>
										brouillon modèle {diffData?.pack_draft ? "oui" : "non"}
									</Badge>
								</div>
								<div className="grid gap-3 md:grid-cols-2">
									<div className="rounded-md border border-border p-3">
										<p className="text-muted-foreground">
											Brouillon lot entier
										</p>
										{draftFigure?.rows?.[0] ? (
											<MetricFigure
												value={draftFigure.rows[0].value}
												citation={draftFigure.citation?.version ?? ""}
												unit={undefined}
											/>
										) : (
											<p>Aucun chiffre brouillon.</p>
										)}
									</div>
									<div className="rounded-md border border-border p-3">
										<p className="text-muted-foreground">Live lot entier</p>
										{signedFigure?.rows?.[0] ? (
											<MetricFigure
												value={signedFigure.rows[0].value}
												citation={signedFigure.citation?.version ?? ""}
												unit={undefined}
											/>
										) : (
											<p>Pas encore de chiffre live.</p>
										)}
									</div>
								</div>
							</>
						) : (
							<div className="space-y-2">
								<p>Pas encore de brouillon à comparer.</p>
								<Link
									href={`/dashboard/setup?step=build&domain=${domain}`}
									className="underline"
								>
									Ouvrir Construire
								</Link>
								<p className="text-muted-foreground">Live lot entier</p>
								{signedFigure?.rows?.[0] ? (
									<MetricFigure
										value={signedFigure.rows[0].value}
										citation={signedFigure.citation?.version ?? ""}
										unit={undefined}
									/>
								) : (
									<p>Pas encore de chiffre live.</p>
								)}
							</div>
						)}
						<OntologyBlastRadiusList blast={diffData?.ontology_blast_radius} />
						<p className="text-muted-foreground">
							État de construction :{" "}
							{signedNoDraft
								? "live"
								: healthData?.status === "draft"
									? "brouillon"
									: healthData?.status === "live"
										? "live"
										: (healthData?.status ?? "aucun")}{" "}
							· dérive de schéma :{" "}
							{healthData?.drift?.ok ? "aucune" : "détectée"} · empreinte :{" "}
							{compareData?.same_fingerprint
								? "brouillon et live identiques"
								: "brouillon et live différents, ou brouillon absent"}
						</p>
						<p className="text-muted-foreground">
							Tests :{" "}
							{Array.isArray(
								(health.data as { tests?: unknown } | undefined)?.tests,
							)
								? (
										(
											health.data as {
												tests?: Array<{ status?: string }>;
											}
										).tests ?? []
									).length
								: 0}{" "}
							{Array.isArray(
								(health.data as { tests?: unknown } | undefined)?.tests,
							) &&
							(
								(
									health.data as {
										tests?: Array<{ status?: string }>;
									}
								).tests ?? []
							).length === 1
								? "enregistré"
								: "enregistrés"}
							. Ouvrez l’atelier pour le SQL de chaque modèle.
						</p>
					</CardContent>
				</Card>
			) : null}
			{showStep(4) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<UsersIcon className="size-4" />
							Identités non résolues
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						<p>
							{unresolved.length}{" "}
							{unresolved.length === 1
								? "identité encore ouverte"
								: "identités encore ouvertes"}
							. Même identité n’est retenu qu’après une décision humaine. Aucune
							fusion Gold.
						</p>
						<div className="flex flex-col gap-2 md:flex-row">
							<Input
								value={identityQuery}
								onChange={(event) => {
									setIdentityQuery(event.target.value);
									setIdentityPage(0);
								}}
								placeholder="Rechercher un identifiant ou un stream"
							/>
							<select
								className="rounded-md border border-border bg-background px-2 py-1"
								value={identityFilter}
								onChange={(event) => {
									setIdentityFilter(event.target.value as "all" | "missing");
									setIdentityPage(0);
								}}
							>
								<option value="all">Toutes les ouvertes</option>
								<option value="missing">Contrepartie manquante</option>
							</select>
						</div>
						{identity.isError ? (
							<p className="text-muted-foreground">
								Les identités n’ont pas pu être chargées. Relancez Vérifier
								quand les streams liés sont disponibles.
							</p>
						) : filteredUnresolved.length === 0 ? (
							<p className="text-muted-foreground">
								{identityPairs.length === 0
									? "Aucune correspondance d’identité."
									: "Aucune identité ne correspond à cette recherche."}
							</p>
						) : (
							pageItems.map((pair) => (
								<div
									key={`${pair.left_id}-${pair.right_id}`}
									className="flex flex-col gap-2 rounded-md border border-border p-3 md:flex-row md:items-center md:justify-between"
								>
									<span>
										{pair.left_name ?? pair.left_id} ({pair.left_id}) ↔{" "}
										{pair.right_name ?? pair.right_id ?? "—"}
										{pair.right_id ? ` (${pair.right_id})` : ""} ·{" "}
										{RELATION_LABELS[
											pair.relation as keyof typeof RELATION_LABELS
										] ?? pair.relation}
									</span>
									<div className="flex flex-wrap gap-2">
										{(["same", "narrower", "unresolved"] as const).map(
											(relation) => (
												<Button
													key={relation}
													size="sm"
													variant="outline"
													disabled={saveIdentity.isPending}
													onClick={() =>
														saveIdentity.mutate({
															domain: domain,
															pairs: [
																{
																	left_id: pair.left_id,
																	right_id: pair.right_id,
																	relation,
																},
															],
														})
													}
												>
													{RELATION_LABELS[relation]}
												</Button>
											),
										)}
									</div>
								</div>
							))
						)}
						{filteredUnresolved.length > PAGE_SIZE ? (
							<div className="flex items-center gap-2 pt-2">
								<Button
									size="sm"
									variant="outline"
									disabled={identityPage === 0}
									onClick={() =>
										setIdentityPage((page) => Math.max(0, page - 1))
									}
								>
									Précédent
								</Button>
								<p>
									Page {identityPage + 1} sur {pageCount}
								</p>
								<Button
									size="sm"
									variant="outline"
									disabled={identityPage + 1 >= pageCount}
									onClick={() =>
										setIdentityPage((page) => Math.min(pageCount - 1, page + 1))
									}
								>
									Suivant
								</Button>
							</div>
						) : null}
						{decided.length > 0 ? (
							<div className="space-y-2 pt-2">
								<p className="font-medium">Décisions humaines</p>
								{decided.map((pair) => (
									<p key={`decided-${pair.left_id}-${pair.right_id}`}>
										{pair.left_name ?? pair.left_id} ↔{" "}
										{pair.right_name ?? pair.right_id ?? "—"} ·{" "}
										{RELATION_LABELS[
											pair.relation as keyof typeof RELATION_LABELS
										] ?? pair.relation}
									</p>
								))}
							</div>
						) : null}
					</CardContent>
				</Card>
			) : null}
			{showStep(5) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<PenLineIcon className="size-4" />
							Signer
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						{needsTwoFactor ? (
							<p className="text-sm">
								L’authentification à deux facteurs est requise pour signer.{" "}
								<Link
									href="/dashboard/settings?tab=security"
									className="underline"
								>
									Ouvrir Compte
								</Link>
							</p>
						) : null}
						<div className="space-y-2 text-sm">
							<p className="break-all">
								Empreinte brouillon {definitionData?.draft?.content_hash ?? "—"}
							</p>
							{definitionData?.draft?.content_hash ? (
								<Button
									size="sm"
									variant="outline"
									onClick={() =>
										void copyHash(definitionData.draft?.content_hash)
									}
								>
									Copier l’empreinte brouillon
								</Button>
							) : null}
							<p className="break-all">
								Empreinte signée {definitionData?.signed?.content_hash ?? "—"}
							</p>
							{definitionData?.signed?.content_hash ? (
								<Button
									size="sm"
									variant="outline"
									onClick={() =>
										void copyHash(definitionData.signed?.content_hash)
									}
								>
									Copier l’empreinte signée
								</Button>
							) : null}
						</div>
						{!context.data?.canSign ? (
							<p className="text-sm text-muted-foreground">
								Demandez à un propriétaire ou un admin de signer. Les
								intégrateurs peuvent enregistrer et construire le brouillon.
							</p>
						) : needsTwoFactor ? (
							<p className="text-sm text-muted-foreground">
								La 2FA doit être activée avant que cette signature publie.
							</p>
						) : (
							<p className="text-sm text-muted-foreground">
								La signature publie le brouillon actuel comme lot Gold live.
							</p>
						)}
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Version</TableHead>
									<TableHead>Statut</TableHead>
									<TableHead>Empreinte</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{(definitionData?.versions ?? []).map((item) => (
									<TableRow key={`${item.version}-${item.status}`}>
										<TableCell>{item.version}</TableCell>
										<TableCell>
											{item.status === "signed"
												? "signé"
												: item.status === "superseded"
													? "remplacé"
													: item.status === "draft"
														? "brouillon"
														: item.status}
										</TableCell>
										<TableCell className="break-all">
											{item.content_hash}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
						<div className="flex flex-wrap gap-2">
							{hasDraft ? (
								<>
									<Button onClick={() => void saveBindings()}>
										Enregistrer le brouillon
									</Button>
									<Button
										variant="outline"
										onClick={() => buildDraft.mutate({ domain: domain })}
									>
										Construire le brouillon
									</Button>
								</>
							) : null}
							{context.data?.canSign && definitionData?.draft?.content_hash ? (
								<Button onClick={confirmSign} disabled={needsTwoFactor}>
									Signer
								</Button>
							) : null}
							{context.data?.canSign && definitionData?.signed ? (
								<Button variant="ghost" onClick={confirmRollback}>
									Revenir au lot précédent
								</Button>
							) : null}
							<Link href={`/dashboard?domain=${domain}`} className="underline">
								Ouvrir l’accueil
							</Link>
						</div>
					</CardContent>
				</Card>
			) : null}
			{section === "bind" ? (
				<div className="flex flex-wrap gap-2">
					<Button onClick={() => void saveBindings()}>
						Enregistrer le brouillon
					</Button>
				</div>
			) : null}
			{section === "check" ? (
				<p className="text-sm text-muted-foreground">
					Inspectez les modèles brouillon dans l’atelier, puis revenez ici pour
					vérifier avant de signer.
				</p>
			) : null}
			{section ? null : (
				<div className="flex justify-between">
					<Button
						variant="outline"
						disabled={step === 0}
						onClick={() => setStep((current) => Math.max(0, current - 1))}
					>
						Étape précédente
					</Button>
					<Button
						variant="outline"
						disabled={step === STEPS.length - 1}
						onClick={() =>
							setStep((current) => Math.min(STEPS.length - 1, current + 1))
						}
					>
						Étape suivante
					</Button>
				</div>
			)}
		</div>
	);
}
