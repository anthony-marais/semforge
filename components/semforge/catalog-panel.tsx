"use client";

import { useState } from "react";

import Link from "@/components/routing/link";
import { LineageGraph } from "@/components/semforge/lineage-graph";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
import { trpc } from "@/trpc/client";

type Metric = {
	name: string;
	label: string;
	unit: string;
	version: number | null;
	signed: boolean;
	dimensions: string[];
};

type Schema = {
	built: boolean;
	tables: Array<{
		name: string;
		row_count: number | null;
		columns: Array<{ name: string; type: string; key?: string }>;
		relations: Array<{ to: string; on: string }>;
	}>;
};

type Lineage = {
	nodes: Array<{ id: string; kind: string; label?: string }>;
	edges: Array<{ from: string; to: string }>;
};

export function CatalogPanel({
	section = "all",
	domain: domainOverride,
}: {
	section?: "all" | "metrics" | "gold";
	domain?: string;
} = {}) {
	const context = trpc.semforge.context.useQuery();
	const activeDomain = useActiveDomain();
	const domain = domainOverride ?? activeDomain;
	const metrics = trpc.semforge.metrics.useQuery();
	const schema = trpc.semforge.domainSchema.useQuery({
		domain,
		target: "live",
	});
	const lineage = trpc.semforge.lineage.useQuery({
		domain,
		target: "live",
	});
	const metricRows = (metrics.data as Metric[] | undefined) ?? [];
	const schemaData = schema.data as Schema | undefined;
	const lineageData = lineage.data as Lineage | undefined;

	if (schema.isPending || lineage.isPending || metrics.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-40" />
				<Skeleton className="h-40" />
				<Skeleton className="h-40" />
			</div>
		);
	}

	return (
		<div className="space-y-4">
			{section === "gold" ? null : (
				<Card>
					<CardHeader>
						<CardTitle>Métriques signées</CardTitle>
					</CardHeader>
					<CardContent>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Métrique</TableHead>
									<TableHead>Unité</TableHead>
									<TableHead>Version</TableHead>
									<TableHead>Dimensions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{metricRows.map((metric) => (
									<TableRow key={metric.name}>
										<TableCell>
											<Link
												href={`/dashboard/reports?domain=${domain}`}
												className="underline"
											>
												{metric.label}
											</Link>
										</TableCell>
										<TableCell>{metric.unit}</TableCell>
										<TableCell>
											{metric.signed
												? `${metric.name}@${metric.version}`
												: "non signée"}
										</TableCell>
										<TableCell>
											{(metric.dimensions ?? []).join(", ")}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
						<p className="mt-2 text-xs text-muted-foreground">
							Le catalogue liste les définitions seulement. Les montants restent
							sur l’accueil, Rapports et Assistant.
						</p>
					</CardContent>
				</Card>
			)}
			{section === "metrics" ? null : (
				<>
					<Card>
						<CardHeader>
							<CardTitle>Schéma entrepôt</CardTitle>
						</CardHeader>
						<CardContent className="space-y-4">
							{schemaData?.built ? (
								(schemaData.tables ?? []).map((table) => (
									<GoldTable key={table.name} table={table} />
								))
							) : (
								<p className="text-sm text-muted-foreground">
									Pas encore de schéma entrepôt signé.
								</p>
							)}
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle>Lignage</CardTitle>
						</CardHeader>
						<CardContent className="space-y-2 text-sm">
							<LineageGraph
								nodes={lineageData?.nodes ?? []}
								edges={lineageData?.edges ?? []}
							/>
							{context.data?.role === "reader" ? (
								<p className="text-xs text-muted-foreground">
									Les lecteurs voient seulement le catalogue signé.
								</p>
							) : null}
						</CardContent>
					</Card>
				</>
			)}
		</div>
	);
}

function GoldTable({ table }: { table: Schema["tables"][number] }) {
	const [open, setOpen] = useState(false);
	return (
		<Collapsible open={open} onOpenChange={setOpen}>
			<CollapsibleTrigger className="flex w-full items-center justify-between text-left text-sm font-medium">
				<span>
					{table.name}
					{table.row_count !== null ? ` · ${table.row_count} lignes` : ""}
				</span>
				<span className="text-xs font-normal text-muted-foreground">
					{open ? "Masquer" : "Afficher"}
				</span>
			</CollapsibleTrigger>
			<CollapsibleContent className="mt-2 space-y-2">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Colonne</TableHead>
							<TableHead>Type</TableHead>
							<TableHead>Clé</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{(table.columns ?? []).map((column) => (
							<TableRow key={column.name}>
								<TableCell>{column.name}</TableCell>
								<TableCell>{column.type}</TableCell>
								<TableCell>{column.key ?? ""}</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
				<p className="text-xs text-muted-foreground">
					Relations :{" "}
					{(table.relations ?? [])
						.map((relation) => `${relation.on} → ${relation.to}`)
						.join(" · ") || "aucune"}
				</p>
			</CollapsibleContent>
		</Collapsible>
	);
}
