"use client";

import {
	GaugeIcon,
	PackageIcon,
	SlidersHorizontalIcon,
	TableIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConnectorMark } from "@/components/semforge/connector-mark";
import { PackFlow } from "@/components/semforge/pack-flow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { textValue } from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type PackSummary = {
	id: string;
	version: string;
	title?: { en?: string; fr?: string };
	description?: { en?: string };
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

export function PacksPanel({
	onUsePack,
}: {
	onUsePack?: () => void;
} = {}) {
	const utils = trpc.useUtils();
	const context = trpc.semforge.context.useQuery();
	const packs = trpc.semforge.packs.useQuery();
	const definition = trpc.semforge.definition.useQuery(
		{ domain: "saas_revenue" },
		{ retry: false },
	);
	const activate = trpc.semforge.activateDomain.useMutation();
	const saveDefinition = trpc.semforge.saveDefinition.useMutation();
	const [packId, setPackId] = useState("saas_revenue");
	const [packVersion, setPackVersion] = useState("1.1.0");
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
			toast.success("Proposal saved as tenant draft.");
			router.push("/dashboard/build?tab=sql");
		},
		onError: (error) => toast.error(error.message),
	});
	const [description, setDescription] = useState("");
	const detail = pack.data as PackDetail | undefined;
	const proposal = propose.data as Proposal | undefined;
	const released = (packs.data as PackSummary[] | undefined) ?? [];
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
	const signedPack = definitionData?.signed?.pack_version ?? "1.0.0";

	const openPackOnBind = async (version: string) => {
		if (!context.data?.canIntegrate) return;
		try {
			await activate.mutateAsync({ domain: "saas_revenue" });
			if (version !== signedPack) {
				const source = definitionData?.draft ?? definitionData?.signed;
				await saveDefinition.mutateAsync({
					domain: "saas_revenue",
					bindings: source?.bindings ?? {},
					parameters: source?.parameters ?? {},
					packVersion: version,
				});
				await utils.semforge.definition.invalidate();
				toast.success(`Draft opened on pack ${version}. Live stays signed.`);
			}
			if (onUsePack) onUsePack();
			else router.push("/dashboard/setup?step=bind");
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "Could not open pack",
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
				Released definitions: inputs, SQL models, parameters, and metric names.
				Figures never appear here. Binding happens in the next Setup step.
			</p>
			<div className="grid gap-4 md:grid-cols-2">
				{released.map((item) => {
					const isOpen = packId === item.id && packVersion === item.version;
					return (
						<Card key={packKey(item.id, item.version)}>
							<CardHeader>
								<CardTitle className="flex items-center gap-2">
									<span className="inline-flex size-9 items-center justify-center rounded-md border border-border">
										<PackageIcon className="size-4" />
									</span>
									<span>
										{item.title?.en ?? item.id}
										<span className="ml-2 font-normal text-muted-foreground">
											{item.version}
										</span>
									</span>
								</CardTitle>
							</CardHeader>
							<CardContent className="space-y-3 text-sm">
								<p className="text-muted-foreground">{item.description?.en}</p>
								<div className="flex flex-wrap gap-1.5">
									{item.version === signedPack ? (
										<Badge>Signed {item.version}</Badge>
									) : (
										<Badge variant="outline">Available {item.version}</Badge>
									)}
									{(item.metrics ?? []).map((metric) => (
										<Badge key={metric} variant="outline">
											<GaugeIcon />
											{metric}
										</Badge>
									))}
								</div>
								<p className="text-xs text-muted-foreground">
									{(item.reports ?? []).length === 1
										? "1 report"
										: `${(item.reports ?? []).length} reports`}{" "}
									· no figures on this fiche
								</p>
								<Button
									variant={isOpen ? "default" : "outline"}
									onClick={() => {
										setPackId(item.id);
										setPackVersion(item.version);
										setModelPath(null);
									}}
								>
									Open fiche
								</Button>
							</CardContent>
						</Card>
					);
				})}
			</div>
			{detail ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<PackageIcon className="size-4" />
							{detail.id} {detail.version}
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4 text-sm">
						<p>Released pack. Figures never appear on this fiche.</p>
						{context.data?.canIntegrate ? (
							<Button
								disabled={activate.isPending || saveDefinition.isPending}
								onClick={() => void openPackOnBind(detail.version)}
							>
								Use this pack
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
													{connector}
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
						<CardTitle>Propose a pack</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						<Textarea
							value={description}
							onChange={(event) => setDescription(event.target.value)}
							placeholder="Describe the domain in natural language. The proposal never includes a metric amount."
						/>
						<Button
							disabled={!description}
							onClick={() => propose.mutate({ description })}
						>
							Propose
						</Button>
						{proposal ? (
							<div className="space-y-2 text-sm">
								<p>
									{proposal.pack_id} {proposal.version} · confidence{" "}
									{proposal.confidence}
								</p>
								<p className="text-muted-foreground">{proposal.note}</p>
								<p>Reasons: {proposal.reasons.join(", ")}</p>
								<Button
									disabled={
										saveDraft.isPending ||
										!proposal.pack_yaml ||
										!proposal.models
									}
									onClick={() =>
										saveDraft.mutate({
											domain: "saas_revenue",
											pack_yaml: proposal.pack_yaml ?? "",
											models: proposal.models ?? {},
										})
									}
								>
									Apply as tenant draft
								</Button>
							</div>
						) : null}
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
