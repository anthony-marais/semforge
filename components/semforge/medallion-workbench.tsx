"use client";

import {
	DatabaseIcon,
	GaugeIcon,
	LayersIcon,
	TableIcon,
	WavesIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { CatalogPanel } from "@/components/semforge/catalog-panel";
import { MedallionDag } from "@/components/semforge/medallion-dag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { logger } from "@/lib/logger";
import {
	kindLabel,
	MEDALLION_KINDS,
	type MedallionEdge,
	type MedallionNode,
} from "@/lib/semforge/medallion-graph";
import { formatParisDate, textValue } from "@/lib/semforge/months";

function nodeStatusLabel(status: string): string {
	if (status === "success" || status === "succeeded" || status === "pass") {
		return "réussi";
	}
	if (status === "fail" || status === "failed") return "échec";
	if (status === "idle") return "en attente";
	if (status === "running") return "en cours";
	return status;
}

function packSourceLabel(source?: string): string {
	if (!source || source === "released") return "pack publié";
	if (source === "tenant_model") return "modèle tenant";
	return source;
}
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

type BuildView = {
	nodes?: MedallionNode[];
	edges?: MedallionEdge[];
	tests?: Array<{ name: string; status: string; failures?: number }>;
	rejects?: Array<Record<string, unknown>>;
	sql?: Record<string, string>;
	row_counts?: Record<string, number>;
	pack_source?: string;
	gold_engine?: string;
	dbt_matched?: boolean;
	silver?: Record<
		string,
		{ row_count?: number; preview?: Array<Record<string, unknown>> }
	>;
	node_status?: Record<string, string>;
	impact?: Record<string, { upstream?: string[]; downstream?: string[] }>;
	history?: Array<{
		id: string;
		status: string;
		target?: string | null;
		created_at?: string | null;
	}>;
	freshness?: string | null;
};

type PackDraft = {
	source: string;
	pack_yaml: string;
	models: Record<string, string>;
};

type Compare = {
	same_fingerprint?: boolean;
	left?: { row_counts?: Record<string, number> | null };
	right?: { row_counts?: Record<string, number> | null };
};

type Health = {
	drift?: { ok?: boolean };
	status?: string;
	built_at?: string | null;
};

function KindIcon({ kind }: { kind: string }) {
	if (kind === "stream") return <WavesIcon className="size-3.5" />;
	if (kind === "staging") return <TableIcon className="size-3.5" />;
	if (kind === "intermediate") return <LayersIcon className="size-3.5" />;
	if (kind === "gold") return <DatabaseIcon className="size-3.5" />;
	if (kind === "metric") return <GaugeIcon className="size-3.5" />;
	return <TableIcon className="size-3.5" />;
}

export function MedallionWorkbench({
	initialNode,
	initialPane,
}: {
	initialNode?: string;
	initialPane?: string;
}) {
	const utils = trpc.useUtils();
	const domain = useActiveDomain();
	const build = trpc.semforge.buildView.useQuery(
		{ domain, target: "draft" },
		{ retry: false },
	);
	const lineage = trpc.semforge.lineage.useQuery(
		{ domain, target: "draft" },
		{ retry: false, enabled: build.isError },
	);
	const schema = trpc.semforge.domainSchema.useQuery(
		{ domain, target: "draft" },
		{ retry: false },
	);
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ enabled: Boolean(domain), retry: false },
	);
	const health = trpc.semforge.domainHealth.useQuery(
		{ domain },
		{ retry: false },
	);
	const compare = trpc.semforge.compareBuilds.useQuery(
		{ domain },
		{ retry: false },
	);
	const packDraft = trpc.semforge.packDraft.useQuery(
		{ domain },
		{ retry: false },
	);
	const saveDraft = trpc.semforge.savePackDraft.useMutation({
		onSuccess: () => utils.semforge.packDraft.invalidate(),
	});
	const validateDraft = trpc.semforge.validatePackDraft.useMutation();
	const connections = trpc.semforge.connections.useQuery(undefined, {
		retry: false,
	});
	const loadedSource = (
		(connections.data as Array<{ last_load_at?: string | null }> | undefined) ??
		[]
	).some((row) => Boolean(row.last_load_at));
	const buildDraft = trpc.semforge.buildDraft.useMutation({
		onSuccess: async () => {
			await Promise.all([
				utils.semforge.buildView.invalidate(),
				utils.semforge.domainHealth.invalidate(),
				utils.semforge.compareBuilds.invalidate(),
				utils.semforge.definition.invalidate(),
				utils.semforge.runs.invalidate(),
			]);
			toast.success("Brouillon construit. Rien n’est publié.");
		},
		onError: (error) => {
			logger.error({ error }, "Draft build failed");
			toast.error(
				error instanceof Error
					? error.message
					: "La construction du brouillon a échoué.",
			);
		},
	});

	const viewData = build.data as BuildView | undefined;
	const lineageData = lineage.data as
		| { nodes?: MedallionNode[]; edges?: MedallionEdge[] }
		| undefined;
	const nodes = useMemo(
		() => viewData?.nodes ?? lineageData?.nodes ?? [],
		[lineageData?.nodes, viewData?.nodes],
	);
	const edges = useMemo(
		() => viewData?.edges ?? lineageData?.edges ?? [],
		[lineageData?.edges, viewData?.edges],
	);
	const firstGold =
		nodes.find((node) => node.kind === "gold")?.id ?? nodes[0]?.id ?? null;
	const [selected, setSelected] = useState<string | null>(initialNode ?? null);
	const [selectedDomain, setSelectedDomain] = useState(domain);
	if (selectedDomain !== domain) {
		setSelectedDomain(domain);
		setSelected(null);
	}
	const [query, setQuery] = useState("");
	const [hiddenKinds, setHiddenKinds] = useState<string[]>([]);
	const [packYaml, setPackYaml] = useState<string | null>(null);
	const [models, setModels] = useState<Record<string, string> | null>(null);
	const [modelPath, setModelPath] = useState<string | null>(null);
	const [errors, setErrors] = useState<
		Array<{ field: string; reason: string }>
	>([]);
	const [pane, setPane] = useState(initialPane ?? "preview");

	const selectedId = selected ?? initialNode ?? firstGold;
	const selectedNode = nodes.find((node) => node.id === selectedId) ?? null;
	const visibleNodes = nodes.filter((node) => !hiddenKinds.includes(node.kind));
	const visibleIds = new Set(visibleNodes.map((node) => node.id));
	const visibleEdges = edges.filter(
		(edge) => visibleIds.has(edge.from) && visibleIds.has(edge.to),
	);

	const draft = packDraft.data as PackDraft | undefined;
	const yamlValue = packYaml ?? draft?.pack_yaml ?? "";
	const modelMap = models ?? draft?.models ?? {};
	const selectedPath = modelPath ?? Object.keys(modelMap)[0] ?? null;
	const healthData = health.data as Health | undefined;
	const definitionData = definition.data as
		| { signed?: unknown; draft?: unknown }
		| undefined;
	const signedLive = Boolean(definitionData?.signed);
	const hasDefinitionDraft = Boolean(definitionData?.draft);
	const compareData = compare.data as Compare | undefined;

	const schemaTables =
		(schema.data as { tables?: Array<{ name: string }> } | undefined)?.tables ??
		[];
	const previewTable =
		selectedNode && schemaTables.some((table) => table.name === selectedNode.id)
			? selectedNode.id
			: (schemaTables[0]?.name ?? "");
	const draftPreview = trpc.semforge.goldPreview.useQuery(
		{ domain, table: previewTable, target: "draft" },
		{ retry: false, enabled: Boolean(previewTable) },
	);
	const livePreview = trpc.semforge.goldPreview.useQuery(
		{ domain, table: previewTable, target: "live" },
		{
			retry: false,
			enabled: Boolean(previewTable) && draftPreview.isError,
		},
	);
	const preview = draftPreview.data ? draftPreview : livePreview;
	const previewRows = ((
		preview.data as { rows?: Array<Record<string, unknown>> } | undefined
	)?.rows ?? []) as Array<Record<string, unknown>>;
	const previewColumns = previewRows[0] ? Object.keys(previewRows[0]) : [];
	const silverPreview =
		selectedId && viewData?.silver?.[selectedId]?.preview
			? viewData.silver[selectedId].preview
			: [];
	const silverColumns = silverPreview?.[0] ? Object.keys(silverPreview[0]) : [];

	const grouped = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return MEDALLION_KINDS.map((kind) => ({
			kind,
			nodes: nodes.filter((node) => {
				if (node.kind !== kind) return false;
				if (!needle) return true;
				return (
					node.id.toLowerCase().includes(needle) ||
					(node.label ?? "").toLowerCase().includes(needle)
				);
			}),
		})).filter((group) => group.nodes.length > 0);
	}, [nodes, query]);

	const persist = async () => {
		if (!yamlValue) return;
		try {
			const result = (await validateDraft.mutateAsync({
				domain,
				pack_yaml: yamlValue,
				models: modelMap,
			})) as {
				ok?: boolean;
				errors?: Array<{ field: string; reason: string }>;
			};
			if (!result.ok) {
				setErrors(result.errors ?? []);
				toast.error("Validation échouée. Le SQL doit rester SELECT ou WITH.");
				return;
			}
			setErrors([]);
			await saveDraft.mutateAsync({
				domain,
				pack_yaml: yamlValue,
				models: modelMap,
			});
			toast.success(
				"Brouillon du pack enregistré. Reconstruisez, puis signez pour publier.",
			);
		} catch (error) {
			logger.error({ error }, "Pack draft save failed");
			toast.error("Le brouillon du pack n’a pas pu être enregistré.");
		}
	};

	if (build.isPending || packDraft.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-10 w-full" />
				<Skeleton className="h-[32rem]" />
			</div>
		);
	}

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
				<Badge
					variant={signedLive && !hasDefinitionDraft ? "default" : "secondary"}
				>
					{signedLive && !hasDefinitionDraft
						? "Live signé"
						: hasDefinitionDraft || healthData?.status === "draft"
							? "Brouillon ouvert"
							: healthData?.status === "live"
								? "Live signé"
								: "Pas encore construit"}
				</Badge>
				<span className="text-xs text-muted-foreground">
					Dérive : {healthData?.drift?.ok ? "aucune" : "détectée"}
				</span>
				<span className="text-xs text-muted-foreground">
					Empreinte :{" "}
					{compareData?.same_fingerprint ? "identique" : "différente"}
				</span>
				<span className="text-xs text-muted-foreground">
					Fraîcheur :{" "}
					{formatParisDate(viewData?.freshness ?? healthData?.built_at)}
				</span>
				<span className="text-xs text-muted-foreground">
					Moteur : {viewData?.gold_engine ?? "dbt"}
				</span>
				<div className="ml-auto flex flex-wrap gap-2">
					<Button
						size="sm"
						onClick={() => buildDraft.mutate({ domain })}
						disabled={buildDraft.isPending || !loadedSource}
					>
						{buildDraft.isPending ? "Construction…" : "Construire le brouillon"}
					</Button>
					<Button
						size="sm"
						variant="outline"
						onClick={() => buildDraft.mutate({ domain })}
						disabled={buildDraft.isPending || !loadedSource}
					>
						Tester le brouillon
					</Button>
				</div>
			</div>

			<div className="grid min-h-[36rem] min-w-0 gap-3 lg:grid-cols-[11.5rem_minmax(0,1fr)]">
				<div className="flex min-h-0 flex-col rounded-md border border-border">
					<div className="space-y-2 border-b border-border p-2">
						<Input
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Rechercher un modèle"
						/>
						<div className="flex flex-wrap gap-1">
							{MEDALLION_KINDS.map((kind) => {
								const hidden = hiddenKinds.includes(kind);
								return (
									<button
										key={kind}
										type="button"
										className={cn(
											"rounded-md border px-1.5 py-0.5 text-[10px]",
											hidden
												? "border-border text-muted-foreground"
												: "border-border bg-muted",
										)}
										onClick={() =>
											setHiddenKinds((current) =>
												current.includes(kind)
													? current.filter((item) => item !== kind)
													: [...current, kind],
											)
										}
									>
										{kindLabel(kind)}
									</button>
								);
							})}
						</div>
					</div>
					<ScrollArea className="h-[32rem]">
						<div className="space-y-3 p-2">
							{grouped.map((group) => (
								<div key={group.kind} className="space-y-1">
									<p className="px-1 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
										{kindLabel(group.kind)}
									</p>
									{group.nodes.map((node) => (
										<button
											key={node.id}
											type="button"
											onClick={() => setSelected(node.id)}
											className={cn(
												"flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs",
												selectedId === node.id
													? "bg-primary text-primary-foreground"
													: "hover:bg-muted",
											)}
										>
											<KindIcon kind={node.kind} />
											<span className="truncate">{node.label ?? node.id}</span>
										</button>
									))}
								</div>
							))}
							{nodes.length === 0 ? (
								<p className="px-1 text-xs text-muted-foreground">
									Construisez un brouillon pour lister les modèles.
								</p>
							) : null}
						</div>
					</ScrollArea>
				</div>

				<div className="grid min-h-0 min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_16rem]">
					<MedallionDag
						nodes={visibleNodes}
						edges={visibleEdges}
						selected={selectedId}
						statuses={viewData?.node_status}
						query={query}
						onSelect={setSelected}
					/>

					<div className="flex min-h-0 flex-col rounded-md border border-border">
						<div className="border-b border-border px-3 py-2">
							<p className="text-sm font-medium">
								{selectedNode?.label ?? selectedId ?? "Inspecteur"}
							</p>
							<p className="text-xs text-muted-foreground">
								{selectedNode
									? `${kindLabel(selectedNode.kind)} · ${nodeStatusLabel(
											viewData?.node_status?.[selectedNode.id] ?? "idle",
										)}`
									: "Sélectionnez un nœud sur le graphe"}
							</p>
						</div>
						<ScrollArea className="h-56 xl:h-[32rem]">
							<div className="space-y-3 p-3 text-sm">
								<p>
									Lignes :{" "}
									{selectedId &&
									viewData?.row_counts?.[selectedId] !== undefined
										? viewData.row_counts[selectedId]
										: "pas encore construit"}
								</p>
								<p className="text-xs text-muted-foreground">
									Dépend de :{" "}
									{(selectedId &&
										viewData?.impact?.[selectedId]?.upstream?.join(", ")) ||
										"—"}
								</p>
								<p className="text-xs text-muted-foreground">
									Impacte :{" "}
									{(selectedId &&
										viewData?.impact?.[selectedId]?.downstream?.join(", ")) ||
										"—"}
								</p>
								<pre className="max-h-56 overflow-auto rounded-md border border-border p-2 text-[11px] break-all whitespace-pre-wrap">
									{(selectedId && viewData?.sql?.[selectedId]) ||
										"Pas encore de SQL compilé pour ce nœud."}
								</pre>
								<p className="text-xs text-muted-foreground">
									Source du modèle : {packSourceLabel(viewData?.pack_source)}.
									Le lot publié reste verrouillé. Rien n’est publié sans
									signature.
								</p>
							</div>
						</ScrollArea>
					</div>
				</div>
			</div>

			<Tabs
				value={pane}
				onValueChange={(value) => {
					if (typeof value === "string") setPane(value);
				}}
			>
				<TabsList>
					<TabsTrigger value="preview">Aperçu</TabsTrigger>
					<TabsTrigger value="tests">Tests</TabsTrigger>
					<TabsTrigger value="history">Historique</TabsTrigger>
					<TabsTrigger value="draft">SQL brouillon</TabsTrigger>
					<TabsTrigger value="gold">Schéma Gold</TabsTrigger>
				</TabsList>
				<TabsContent value="preview" className="space-y-3">
					{selectedNode?.kind === "gold" || previewRows.length > 0 ? (
						previewRows.length > 0 ? (
							<Table>
								<TableHeader>
									<TableRow>
										{previewColumns.map((column) => (
											<TableHead key={column}>{column}</TableHead>
										))}
									</TableRow>
								</TableHeader>
								<TableBody>
									{previewRows.map((row, index) => (
										<TableRow key={index}>
											{previewColumns.map((column) => (
												<TableCell key={column}>
													{textValue(row[column])}
												</TableCell>
											))}
										</TableRow>
									))}
								</TableBody>
							</Table>
						) : (
							<p className="text-sm text-muted-foreground">
								Construisez un brouillon pour prévisualiser les lignes. Les
								montants restent sur les métriques citées.
							</p>
						)
					) : silverPreview && silverPreview.length > 0 ? (
						<Table>
							<TableHeader>
								<TableRow>
									{silverColumns.map((column) => (
										<TableHead key={column}>{column}</TableHead>
									))}
								</TableRow>
							</TableHeader>
							<TableBody>
								{silverPreview.map((row, index) => (
									<TableRow key={index}>
										{silverColumns.map((column) => (
											<TableCell key={column}>
												{textValue(row[column])}
											</TableCell>
										))}
									</TableRow>
								))}
							</TableBody>
						</Table>
					) : (
						<p className="text-sm text-muted-foreground">
							Sélectionnez un nœud Gold pour un aperçu borné, ou construisez
							d’abord un brouillon.
						</p>
					)}
				</TabsContent>
				<TabsContent value="tests" className="space-y-2 text-sm">
					{(viewData?.tests ?? []).length === 0 ? (
						<p className="text-muted-foreground">
							Pas encore de tests sur ce brouillon.
						</p>
					) : (
						(viewData?.tests ?? []).map((test) => (
							<p
								key={test.name}
								className={
									test.status === "fail" ? "text-destructive" : undefined
								}
							>
								{test.name} · {nodeStatusLabel(test.status)}
								{test.status === "fail"
									? ` · ${test.failures ?? 0} ligne(s)`
									: ""}
							</p>
						))
					)}
					<p className="text-muted-foreground">
						{(viewData?.rejects ?? []).length} échantillon(s) de rejet
					</p>
				</TabsContent>
				<TabsContent value="history" className="space-y-1 text-sm">
					{(viewData?.history ?? []).length === 0 ? (
						<p className="text-muted-foreground">
							Pas encore de construction de brouillon.
						</p>
					) : (
						(viewData?.history ?? []).map((run) => (
							<p key={run.id}>
								{run.target === "live" ? "live" : "brouillon"} ·{" "}
								{nodeStatusLabel(run.status)}
								{run.created_at ? ` · ${formatParisDate(run.created_at)}` : ""}
							</p>
						))
					)}
				</TabsContent>
				<TabsContent value="draft" className="space-y-3">
					<p className="text-sm text-muted-foreground">
						Les modifications créent un brouillon tenant. dbt est le seul
						calculateur. Le SQL reste SELECT ou WITH. Les montants restent sur
						les métriques citées.
					</p>
					<Textarea
						value={yamlValue}
						onChange={(event) => setPackYaml(event.target.value)}
						className="min-h-32 font-mono text-xs"
					/>
					<div className="flex flex-wrap gap-2">
						{Object.keys(modelMap).map((path) => (
							<Button
								key={path}
								size="sm"
								variant={selectedPath === path ? "default" : "outline"}
								onClick={() => setModelPath(path)}
							>
								{path.split("/").pop()}
							</Button>
						))}
					</div>
					{selectedPath ? (
						<Textarea
							value={modelMap[selectedPath] ?? ""}
							onChange={(event) =>
								setModels({
									...modelMap,
									[selectedPath]: event.target.value,
								})
							}
							className="min-h-40 font-mono text-xs"
						/>
					) : null}
					<Button onClick={() => void persist()}>
						Valider et enregistrer le brouillon
					</Button>
					{errors.length > 0 ? (
						<ul className="list-disc pl-5 text-sm text-destructive">
							{errors.map((error) => (
								<li key={`${error.field}-${error.reason}`}>
									{error.field}: {error.reason}
								</li>
							))}
						</ul>
					) : null}
				</TabsContent>
				<TabsContent value="gold">
					<CatalogPanel section="gold" domain={domain} />
				</TabsContent>
			</Tabs>
		</div>
	);
}
