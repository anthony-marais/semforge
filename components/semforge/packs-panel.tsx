"use client";

import { GaugeIcon, SlidersHorizontalIcon, TableIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
	ConnectorMark,
	PackMark,
	connectorMark,
} from "@/components/semforge/connector-mark";
import { PackFlow } from "@/components/semforge/pack-flow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { textValue } from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type PackSummary = {
	id: string;
	version: string;
	title?: { en?: string; fr?: string };
	description?: { en?: string; fr?: string };
	metrics?: string[];
	reports?: string[];
};

type ColumnSpec = {
	type?: string;
	required?: boolean;
	synonyms?: string[];
};

type InputSpec = {
	required?: boolean;
	columns?: Record<string, ColumnSpec>;
	methods?: Record<string, { connectors?: string[] }>;
};

type PackDetail = PackSummary & {
	pack_yaml?: string;
	models?: Array<{ path: string; name: string; kind: string }>;
	inputs?: Record<string, InputSpec>;
	parameters?: Record<string, { default?: unknown; options?: string[] }>;
	reports?: string[];
};

type Proposal = {
	pack_id: string;
	version: string;
	confidence: number;
	reasons: string[];
	note: string;
	pack_yaml?: string;
	models?: Record<string, string>;
};

type OntologyCandidate = {
	pack: string;
	version: string;
};

const KIND_ORDER = ["staging", "intermediate", "gold"] as const;

function formatSql(sql: string): string {
	return sql
		.replace(/\s+/g, " ")
		.replace(
			/\b(SELECT|FROM|WHERE|JOIN|LEFT JOIN|GROUP BY|ORDER BY|WITH)\b/gi,
			"\n$1",
		)
		.trim();
}

function packKey(id: string, version: string) {
	return `${id}@${version}`;
}

function inputConnectors(spec: InputSpec): string[] {
	const ids = new Set<string>();
	for (const method of Object.values(spec.methods ?? {})) {
		for (const connector of method.connectors ?? []) ids.add(connector);
	}
	return [...ids];
}

function latestVersion(id: string, released: PackSummary[]): string {
	const versions = released
		.filter((item) => item.id === id)
		.map((item) => item.version)
		.sort();
	return versions.at(-1) ?? "1.0.0";
}

function PackCatalogCard({
	item,
	isOpen,
	isProposed,
	canIntegrate,
	installPending,
	onOpen,
	onInstall,
}: {
	item: PackSummary;
	isOpen: boolean;
	isProposed: boolean;
	canIntegrate: boolean;
	installPending: boolean;
	onOpen: () => void;
	onInstall: () => void;
}) {
	const definition = trpc.semforge.definition.useQuery(
		{ domain: item.id },
		{ retry: false },
	);
	const signedPack =
		(
			definition.data as
				| { signed?: { pack_version?: string } | null }
				| undefined
		)?.signed?.pack_version ?? null;
	const isSigned = Boolean(signedPack) && item.version === signedPack;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<PackMark id={item.id} />
					<span>
						{item.title?.fr ?? item.title?.en ?? item.id}
						<span className="ml-2 font-normal text-muted-foreground">
							{item.version}
						</span>
					</span>
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3 text-sm">
				<p className="text-muted-foreground">
					{item.description?.fr ?? item.description?.en}
				</p>
				<div className="flex flex-wrap gap-1.5">
					{isSigned ? (
						<Badge>Signé {item.version}</Badge>
					) : (
						<Badge variant="outline">Disponible {item.version}</Badge>
					)}
					{isProposed ? <Badge>Proposé</Badge> : null}
					{(item.metrics ?? []).map((metric) => (
						<Badge key={metric} variant="outline">
							<GaugeIcon />
							{metric}
						</Badge>
					))}
				</div>
				<p className="text-xs text-muted-foreground">
					{(item.reports ?? []).length === 1
						? "1 rapport"
						: `${(item.reports ?? []).length} rapports`}{" "}
					· aucun chiffre sur ce pack
				</p>
				<div className="flex flex-wrap gap-2">
					<Button variant={isOpen ? "default" : "outline"} onClick={onOpen}>
						Ouvrir le pack
					</Button>
					{canIntegrate ? (
						<Button disabled={installPending} onClick={onInstall}>
							Installer
						</Button>
					) : null}
				</div>
			</CardContent>
		</Card>
	);
}

export function PacksPanel({
	onUsePack,
	initialPack,
}: {
	onUsePack?: () => void;
	initialPack?: string;
} = {}) {
	const utils = trpc.useUtils();
	const context = trpc.semforge.context.useQuery();
	const packs = trpc.semforge.packs.useQuery();
	const ontology = trpc.semforge.ontology.useQuery(undefined, {
		enabled: Boolean(context.data?.canIntegrate),
		retry: false,
	});
	const domain = useActiveDomain();
	const released = (packs.data as PackSummary[] | undefined) ?? [];
	const [picked, setPicked] = useState<{ id: string; version: string } | null>(
		null,
	);
	const packId = picked?.id ?? initialPack ?? domain;
	const packVersion =
		picked?.version ??
		latestVersion(
			packId,
			released.length > 0
				? released
				: [
						{
							id: packId,
							version: packId === "ops_health" ? "1.0.0" : "1.1.0",
						},
					],
		);
	const definition = trpc.semforge.definition.useQuery(
		{ domain: packId },
		{ retry: false },
	);
	const activate = trpc.semforge.activateDomain.useMutation();
	const saveDefinition = trpc.semforge.saveDefinition.useMutation();
	const pack = trpc.semforge.pack.useQuery(
		{ id: packId, version: packVersion },
		{ enabled: Boolean(packId) },
	);
	const [modelPath, setModelPath] = useState<string | null>(null);
	const model = trpc.semforge.packModel.useQuery(
		{ id: packId, path: modelPath ?? "", version: packVersion },
		{ enabled: Boolean(modelPath) },
	);
	const router = useProgressRouter();
	const propose = trpc.semforge.proposePack.useMutation();
	const saveDraft = trpc.semforge.savePackDraft.useMutation({
		onSuccess: () => {
			toast.success("Proposition enregistrée comme brouillon tenant.");
			router.push(`/dashboard/build?tab=sql&domain=${packId}`);
		},
		onError: (error) => toast.error(error.message),
	});
	const [description, setDescription] = useState("");
	const detail = pack.data as PackDetail | undefined;
	const proposal = propose.data as Proposal | undefined;
	const definitionData = definition.data as
		| {
				signed?: {
					pack_version?: string;
					bindings?: Record<string, unknown>;
					parameters?: Record<string, unknown>;
				} | null;
				draft?: {
					pack_version?: string;
					bindings?: Record<string, unknown>;
					parameters?: Record<string, unknown>;
				} | null;
		  }
		| undefined;
	const proposed = new Set(
		(
			(ontology.data as { pack_candidates?: OntologyCandidate[] } | undefined)
				?.pack_candidates ?? []
		).map((item) => packKey(item.pack, item.version)),
	);

	const installPack = async (id: string, version: string) => {
		if (!context.data?.canIntegrate) return;
		setPicked({ id, version });
		try {
			await activate.mutateAsync({ domain: id });
			await utils.semforge.domains.invalidate();
			const current = (await utils.semforge.definition.fetch({
				domain: id,
			})) as typeof definitionData;
			const liveVersion = current?.signed?.pack_version ?? null;
			if (version !== liveVersion) {
				const source = current?.draft ?? current?.signed;
				await saveDefinition.mutateAsync({
					domain: id,
					bindings: source?.bindings ?? {},
					parameters: source?.parameters ?? {},
					packVersion: version,
				});
				await utils.semforge.definition.invalidate();
				toast.success(
					`Brouillon ouvert sur ${id} ${version}. Le live reste signé.`,
				);
			} else {
				toast.success(`${id} ${version} installé. Liez ensuite les streams.`);
			}
			if (onUsePack) onUsePack();
			else router.push(`/dashboard/setup?step=bind&domain=${id}`);
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "Could not install pack",
			);
		}
	};

	if (context.isPending || packs.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-28" />
				<Skeleton className="h-48" />
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				Install a released pack: inputs, SQL models, parameters, and metric
				names. Figures never appear here. Binding happens in the next Setup
				step. The live signed definition stays unchanged until signature.
			</p>
			<div className="grid gap-4 md:grid-cols-2">
				{released.map((item) => (
					<PackCatalogCard
						key={packKey(item.id, item.version)}
						item={item}
						isOpen={packId === item.id && packVersion === item.version}
						isProposed={proposed.has(packKey(item.id, item.version))}
						canIntegrate={Boolean(context.data?.canIntegrate)}
						installPending={activate.isPending || saveDefinition.isPending}
						onOpen={() => {
							setPicked({ id: item.id, version: item.version });
							setModelPath(null);
						}}
						onInstall={() => void installPack(item.id, item.version)}
					/>
				))}
			</div>
			{detail ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<PackMark id={detail.id} size="sm" />
							{detail.id} {detail.version}
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4 text-sm">
						<p>Pack publié. Les chiffres n’apparaissent jamais ici.</p>
						{context.data?.canIntegrate ? (
							<Button
								disabled={activate.isPending || saveDefinition.isPending}
								onClick={() => void installPack(detail.id, detail.version)}
							>
								Installer
							</Button>
						) : null}
						<PackFlow
							inputCount={Object.keys(detail.inputs ?? {}).length}
							models={detail.models ?? []}
							metricCount={(detail.metrics ?? []).length}
							reportCount={(detail.reports ?? []).length}
						/>
						<div>
							<p className="mb-2 flex items-center gap-1.5 font-medium">
								<TableIcon className="size-3.5" />
								Inputs
							</p>
							<div className="grid gap-3 md:grid-cols-2">
								{Object.entries(detail.inputs ?? {}).map(([name, spec]) => (
									<div
										key={name}
										className="rounded-md border border-border p-3"
									>
										<div className="flex flex-wrap items-center gap-2">
											<p className="font-medium">{name}</p>
											<Badge variant={spec.required ? "default" : "outline"}>
												{spec.required ? "required" : "optional"}
											</Badge>
										</div>
										<div className="mt-2 flex flex-wrap gap-1.5">
											{inputConnectors(spec).map((connector) => (
												<span
													key={connector}
													className="inline-flex items-center gap-1 text-xs text-muted-foreground"
												>
													<ConnectorMark id={connector} size="sm" />
													{connectorMark(connector).title}
												</span>
											))}
										</div>
										<p className="mt-2 text-xs text-muted-foreground">
											{Object.keys(spec.columns ?? {}).length} columns
										</p>
										{Object.entries(spec.columns ?? {}).map(
											([column, columnSpec]) => (
												<p key={column} className="text-muted-foreground">
													{column} · {columnSpec.type ?? "string"}
													{columnSpec.required ? " · required" : ""}
													{(columnSpec.synonyms ?? []).length > 0
														? ` · synonyms ${columnSpec.synonyms?.join(", ")}`
														: ""}
												</p>
											),
										)}
									</div>
								))}
							</div>
						</div>
						<div>
							<p className="mb-2 flex items-center gap-1.5 font-medium">
								<SlidersHorizontalIcon className="size-3.5" />
								Parameters
							</p>
							<div className="grid gap-2 md:grid-cols-2">
								{Object.entries(detail.parameters ?? {}).map(([name, spec]) => (
									<div
										key={name}
										className="rounded-md border border-border p-3"
									>
										<p className="font-medium">{name}</p>
										<p className="text-muted-foreground">
											default{" "}
											{spec.default == null ? "—" : textValue(spec.default)}
										</p>
										<div className="mt-1 flex flex-wrap gap-1">
											{(spec.options ?? []).map((option) => (
												<Badge key={option} variant="outline">
													{option}
												</Badge>
											))}
										</div>
									</div>
								))}
							</div>
						</div>
						<div>
							<p className="mb-2 flex items-center gap-1.5 font-medium">
								<GaugeIcon className="size-3.5" />
								Metrics
							</p>
							<div className="flex flex-wrap gap-1.5">
								{(detail.metrics ?? []).map((metric) => (
									<Badge key={metric} variant="outline">
										{metric}
									</Badge>
								))}
							</div>
						</div>
						<div>
							<p className="mb-2 font-medium">Models</p>
							{KIND_ORDER.map((kind) => {
								const items = (detail.models ?? []).filter(
									(item) => item.kind === kind,
								);
								if (items.length === 0) return null;
								return (
									<div key={kind} className="mb-2">
										<p className="text-xs tracking-wide text-muted-foreground uppercase">
											{kind}
										</p>
										<div className="mt-1 flex flex-wrap gap-2">
											{items.map((item) => (
												<Button
													key={item.path}
													size="sm"
													variant={
														modelPath === item.path ? "default" : "outline"
													}
													onClick={() => setModelPath(item.path)}
												>
													{item.name}
												</Button>
											))}
										</div>
									</div>
								);
							})}
						</div>
						{model.data ? (
							<pre className="overflow-auto rounded-md border border-border p-3 text-xs">
								{formatSql((model.data as { sql?: string }).sql ?? "")}
							</pre>
						) : null}
					</CardContent>
				</Card>
			) : null}
			{context.data?.canIntegrate ? (
				<Card>
					<CardHeader>
						<CardTitle>Proposer un pack</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						<Textarea
							value={description}
							onChange={(event) => setDescription(event.target.value)}
							placeholder="Décrivez le domaine en langage naturel. La proposition n’inclut jamais un montant de métrique."
						/>
						<Button
							disabled={!description}
							onClick={() => propose.mutate({ description })}
						>
							Proposer
						</Button>
						{proposal ? (
							<div className="space-y-2 text-sm">
								<p>
									{proposal.pack_id} {proposal.version} · confiance{" "}
									{proposal.confidence}
								</p>
								<p className="text-muted-foreground">{proposal.note}</p>
								<p>Motifs : {proposal.reasons.join(", ")}</p>
								<Button
									disabled={
										saveDraft.isPending ||
										!proposal.pack_yaml ||
										!proposal.models
									}
									onClick={() =>
										saveDraft.mutate({
											domain: packId,
											pack_yaml: proposal.pack_yaml ?? "",
											models: proposal.models ?? {},
										})
									}
								>
									Appliquer comme brouillon tenant
								</Button>
							</div>
						) : null}
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
