"use client";

import { useMemo, useState } from "react";

import { LineageGraph } from "@/components/semforge/lineage-graph";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { textValue } from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type BuildView = {
	nodes?: Array<{ id: string; kind: string }>;
	edges?: Array<{ from: string; to: string }>;
	tests?: Array<{ name: string; status: string; failures?: number }>;
	rejects?: Array<Record<string, unknown>>;
	sql?: Record<string, string>;
	row_counts?: Record<string, number>;
	pack_source?: string;
	gold_engine?: string;
	dbt_matched?: boolean;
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

export function AtelierPanel({
	view,
	initialNode,
	onOpenSql,
}: {
	view?: "models" | "dag" | "sql";
	initialNode?: string;
	onOpenSql?: (node: string) => void;
} = {}) {
	const utils = trpc.useUtils();
	const context = trpc.semforge.context.useQuery();
	const build = trpc.semforge.buildView.useQuery(
		{ domain: "saas_revenue", target: "draft" },
		{ enabled: Boolean(context.data?.canIntegrate), retry: false },
	);
	const health = trpc.semforge.domainHealth.useQuery(
		{ domain: "saas_revenue" },
		{ enabled: Boolean(context.data?.canIntegrate), retry: false },
	);
	const compare = trpc.semforge.compareBuilds.useQuery(
		{ domain: "saas_revenue" },
		{ enabled: Boolean(context.data?.canIntegrate), retry: false },
	);
	const packDraft = trpc.semforge.packDraft.useQuery(
		{ domain: "saas_revenue" },
		{ enabled: Boolean(context.data?.canIntegrate), retry: false },
	);
	const saveDraft = trpc.semforge.savePackDraft.useMutation({
		onSuccess: () => utils.semforge.packDraft.invalidate(),
	});
	const validateDraft = trpc.semforge.validatePackDraft.useMutation();
	const buildDraft = trpc.semforge.buildDraft.useMutation({
		onSuccess: async () => {
			await utils.semforge.buildView.invalidate();
			await utils.semforge.domainHealth.invalidate();
			await utils.semforge.compareBuilds.invalidate();
			await utils.semforge.definition.invalidate();
		},
	});
	const [selected, setSelected] = useState<string | null>(null);
	const [previewTable, setPreviewTable] = useState("fact_mrr_month");
	const preview = trpc.semforge.goldPreview.useQuery(
		{ domain: "saas_revenue", table: previewTable, target: "draft" },
		{ enabled: Boolean(context.data?.canIntegrate), retry: false },
	);
	const draft = packDraft.data as PackDraft | undefined;
	const [packYaml, setPackYaml] = useState<string | null>(null);
	const [models, setModels] = useState<Record<string, string> | null>(null);
	const [modelPath, setModelPath] = useState<string | null>(null);
	const [errors, setErrors] = useState<
		Array<{ field: string; reason: string }>
	>([]);
	const [message, setMessage] = useState<string | null>(null);
	const viewData = build.data as BuildView | undefined;
	const viewNodes = viewData?.nodes ?? [];
	const viewEdges = viewData?.edges ?? [];
	const yamlValue = packYaml ?? draft?.pack_yaml ?? "";
	const modelMap = models ?? draft?.models ?? {};
	const selectedPath = modelPath ?? Object.keys(modelMap)[0] ?? null;

	const firstGold =
		viewNodes.find((node) => node.kind === "gold")?.id ??
		viewNodes[0]?.id ??
		null;
	const selectedId = selected ?? initialNode ?? firstGold;

	const compareRows = useMemo(() => {
		const compareData = compare.data as Compare | undefined;
		const left = compareData?.left?.row_counts ?? {};
		const right = compareData?.right?.row_counts ?? {};
		const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])];
		return keys.map((key) => ({
			table: key,
			draft: left[key] ?? "—",
			live: right[key] ?? "—",
		}));
	}, [compare.data]);

	if (context.isPending || build.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-48" />
				<Skeleton className="h-32" />
			</div>
		);
	}
	if (!context.data?.canIntegrate) {
		return (
			<p className="text-sm text-muted-foreground">
				The atelier is hidden for readers.
			</p>
		);
	}

	const persist = async () => {
		if (!yamlValue) return;
		const result = (await validateDraft.mutateAsync({
			domain: "saas_revenue",
			pack_yaml: yamlValue,
			models: modelMap,
		})) as { ok?: boolean; errors?: Array<{ field: string; reason: string }> };
		if (!result.ok) {
			setErrors(result.errors ?? []);
			setMessage("Validation failed. SQL must stay SELECT or WITH.");
			return;
		}
		setErrors([]);
		await saveDraft.mutateAsync({
			domain: "saas_revenue",
			pack_yaml: yamlValue,
			models: modelMap,
		});
		setMessage("Tenant pack draft saved. Rebuild, then sign to publish.");
	};

	const previewRows = ((
		preview.data as { rows?: Array<Record<string, unknown>> } | undefined
	)?.rows ?? []) as Array<Record<string, unknown>>;
	const previewColumns = previewRows[0] ? Object.keys(previewRows[0]) : [];
	const healthData = health.data as
		| {
				drift?: { ok?: boolean; drifts?: unknown };
				tests?: unknown;
				status?: string;
		  }
		| undefined;
	const compareData = compare.data as Compare | undefined;

	const showModels = !view || view === "models";
	const showDag = !view || view === "dag";
	const showSql = !view || view === "sql";

	return (
		<div className="space-y-4">
			{showModels ? (
				<Card>
					<CardHeader>
						<CardTitle>Models</CardTitle>
					</CardHeader>
					<CardContent className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
						{viewNodes.map((node) => (
							<button
								key={node.id}
								type="button"
								className="block w-full rounded-md px-2 py-1 text-left text-sm hover:bg-muted"
								onClick={() => {
									setSelected(node.id);
									onOpenSql?.(node.id);
								}}
							>
								<span className="text-xs text-muted-foreground">
									{node.kind}
								</span>
								<br />
								{node.id}
							</button>
						))}
					</CardContent>
				</Card>
			) : null}
			{showDag ? (
				<Card>
					<CardHeader>
						<CardTitle>DAG</CardTitle>
					</CardHeader>
					<CardContent>
						<LineageGraph
							nodes={viewNodes}
							edges={viewEdges}
							selected={selectedId}
							onSelect={(nodeId) => {
								setSelected(nodeId);
								onOpenSql?.(nodeId);
							}}
						/>
					</CardContent>
				</Card>
			) : null}
			{showSql ? (
				<Card>
					<CardHeader>
						<CardTitle>{selectedId ?? "Node"}</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						<p>
							Rows:{" "}
							{selectedId && viewData?.row_counts?.[selectedId] !== undefined
								? viewData.row_counts[selectedId]
								: selectedId
									? "not built yet"
									: "Build a draft to read row counts."}
						</p>
						<p>Pack source: {viewData?.pack_source ?? "released"}</p>
						<pre className="max-h-64 overflow-auto rounded-md border border-border p-2 text-xs">
							{(selectedId && viewData?.sql?.[selectedId]) ||
								(selectedId
									? "No compiled SQL for this node yet."
									: "Build a draft to compile SQL.")}
						</pre>
						<p className="text-xs text-muted-foreground">
							Depends on:{" "}
							{viewEdges
								.filter((edge) => edge.to === selectedId)
								.map((edge) => edge.from)
								.join(", ") || "—"}
						</p>
					</CardContent>
				</Card>
			) : null}
			{showModels || showDag ? (
				<div className="grid gap-4 lg:grid-cols-2">
					<Card>
						<CardHeader>
							<CardTitle>Tests and rejects</CardTitle>
						</CardHeader>
						<CardContent className="space-y-2 text-sm">
							{(viewData?.tests ?? []).map((test) => (
								<p key={test.name}>
									{test.name} · {test.status}
								</p>
							))}
							<p className="text-muted-foreground">
								{(viewData?.rejects ?? []).length} reject sample(s)
							</p>
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle>Health and compare</CardTitle>
						</CardHeader>
						<CardContent className="space-y-2 text-sm">
							<p>
								{healthData?.status === "live"
									? "Live signed"
									: healthData?.status === "draft"
										? "Draft open"
										: "No build yet"}
							</p>
							<p>Schema drift: {healthData?.drift?.ok ? "none" : "detected"}</p>
							<p>
								Fingerprint:{" "}
								{compareData?.same_fingerprint ? "same" : "different"}
								{compareData?.same_fingerprint
									? ". Draft and live warehouse match."
									: ". Draft and live differ, or the draft is missing."}
							</p>
							{compareRows.length > 0 ? (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Table</TableHead>
											<TableHead>Draft rows</TableHead>
											<TableHead>Live rows</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{compareRows.map((row) => (
											<TableRow key={row.table}>
												<TableCell>{row.table}</TableCell>
												<TableCell>{row.draft}</TableCell>
												<TableCell>{row.live}</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							) : null}
						</CardContent>
					</Card>
				</div>
			) : null}
			{showSql || !view ? (
				<>
					<Card>
						<CardHeader>
							<CardTitle>Bounded preview</CardTitle>
						</CardHeader>
						<CardContent className="space-y-3">
							<div className="flex gap-2">
								{["fact_mrr_month", "dim_account", "dim_month"].map((table) => (
									<Button
										key={table}
										size="sm"
										variant={previewTable === table ? "default" : "outline"}
										onClick={() => setPreviewTable(table)}
									>
										{table}
									</Button>
								))}
							</div>
							{previewRows.length > 0 ? (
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
									Build a draft to preview warehouse rows.
								</p>
							)}
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle>Tenant pack draft</CardTitle>
						</CardHeader>
						<CardContent className="space-y-3">
							<p className="text-sm text-muted-foreground">
								The released saas_revenue pack stays locked. Edits create a
								tenant draft SQL.{" "}
								{viewData?.dbt_matched
									? "dbt compiled and published this warehouse after matching the Python candidate for every signed month."
									: "The warehouse stays on the Python engine until dbt matches every signed month."}{" "}
								SQL is SELECT or WITH only. Nothing is published without
								signature.
							</p>
							<Textarea
								value={yamlValue}
								onChange={(event) => setPackYaml(event.target.value)}
								className="min-h-40 font-mono text-xs"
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
							<div className="flex flex-wrap gap-2">
								<Button onClick={() => void persist()}>
									Validate and save draft
								</Button>
								<Button
									variant="outline"
									onClick={() => buildDraft.mutate({ domain: "saas_revenue" })}
								>
									Build draft
								</Button>
							</div>
							{errors.length > 0 ? (
								<ul className="list-disc pl-5 text-sm text-destructive">
									{errors.map((error) => (
										<li key={`${error.field}-${error.reason}`}>
											{error.field}: {error.reason}
										</li>
									))}
								</ul>
							) : null}
							{message ? (
								<p className="text-sm text-muted-foreground">{message}</p>
							) : null}
						</CardContent>
					</Card>
				</>
			) : null}
		</div>
	);
}
