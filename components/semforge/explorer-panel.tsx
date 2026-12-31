"use client";

import { useEffect, useState } from "react";

import {
	CitationLine,
	type PublishedLineage,
	PublishedFiche,
	type RelatedLink,
	RecordTable,
} from "@/components/semforge/published-fiche";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { trpc } from "@/trpc/client";

type PublishedCatalog = {
	domain?: string;
	objects?: Array<{
		id: string;
		kind?: string;
		concept?: string;
		attributes?: string[];
		grain?: string[];
	}>;
	concepts?: Array<{ id: string; name?: string }>;
	questions?: string[];
};

type LookupResult = {
	record?: Record<string, unknown>;
	related?: RelatedLink[];
	identity?: string;
	citation?: { version?: string };
	lineage?: PublishedLineage;
};

type RecordsResult = {
	rows?: Array<Record<string, unknown>>;
	citation?: { version?: string };
	lineage?: PublishedLineage;
};

export function ExplorerPanel() {
	const domain = useActiveDomain();
	const published = trpc.semforge.published.useQuery(
		{ domain },
		{ enabled: Boolean(domain), retry: false },
	);
	const catalog = published.data as PublishedCatalog | undefined;
	const objects = catalog?.objects ?? [];
	const [dataset, setDataset] = useState("");
	const selected = dataset || objects[0]?.id || "";
	const selectedObject = objects.find((item) => item.id === selected);
	const grainKey = selectedObject?.grain?.[0] ?? "id";
	const attributes = selectedObject?.attributes ?? [];
	const filterable = attributes.filter((attr) => attr !== grainKey);
	const dimension = attributes.find(
		(attr) => !(selectedObject?.grain ?? []).includes(attr),
	);
	const [keyValue, setKeyValue] = useState("");
	const [filterAttr, setFilterAttr] = useState("");
	const [filterValue, setFilterValue] = useState("");
	const lookup = trpc.semforge.lookupEntity.useMutation();
	const records = trpc.semforge.queryRecords.useMutation();
	const lookupResult = lookup.data as LookupResult | undefined;
	const recordsResult = records.data as RecordsResult | undefined;
	const selectedFilter = filterAttr || filterable[0] || "";

	useEffect(() => {
		if (!domain || !selected) return;
		lookup.reset();
		records.mutate({ domain, dataset: selected, target: "live", limit: 20 });
		// List the published dataset first; fiche opens by grain key.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [domain, selected]);

	const listRecords = (filters?: Record<string, string>) => {
		if (!selected) return;
		records.mutate({
			domain,
			dataset: selected,
			target: "live",
			limit: 20,
			filters,
		});
	};

	const openFiche = (value: string) => {
		const trimmed = value.trim();
		if (!selected || !trimmed) return;
		setKeyValue(trimmed);
		lookup.mutate({
			domain,
			dataset: selected,
			key: grainKey,
			value: trimmed,
			target: "live",
		});
	};

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				L’explorateur lit le Gold signé. Listez les records, ouvrez une fiche
				par la clé de grain, puis lisez les liens cités.
			</p>
			<div className="flex flex-wrap gap-2">
				{objects.map((item) => (
					<Button
						key={item.id}
						variant={selected === item.id ? "default" : "outline"}
						onClick={() => {
							setDataset(item.id);
							setKeyValue("");
						}}
					>
						{item.id}
					</Button>
				))}
			</div>
			<div className="flex flex-col gap-2 md:flex-row">
				<Input
					value={keyValue}
					onChange={(event) => setKeyValue(event.target.value)}
					placeholder={`Clé ${grainKey}`}
					onKeyDown={(event) => {
						if (event.key === "Enter") openFiche(keyValue);
					}}
				/>
				<Button
					disabled={!selected || !keyValue.trim() || lookup.isPending}
					onClick={() => openFiche(keyValue)}
				>
					Ouvrir la fiche
				</Button>
			</div>
			{filterable.length > 0 ? (
				<div className="flex flex-col gap-2 md:flex-row">
					<select
						className="rounded-md border border-border bg-background px-2 py-1 text-sm"
						value={selectedFilter}
						onChange={(event) => setFilterAttr(event.target.value)}
					>
						{filterable.map((attr) => (
							<option key={attr} value={attr}>
								{attr}
							</option>
						))}
					</select>
					<Input
						value={filterValue}
						onChange={(event) => setFilterValue(event.target.value)}
						placeholder="Égalité"
					/>
					<Button
						variant="outline"
						disabled={!selected || !selectedFilter || !filterValue.trim()}
						onClick={() =>
							listRecords({ [selectedFilter]: filterValue.trim() })
						}
					>
						Filtrer
					</Button>
					<Button
						variant="outline"
						disabled={!selected || records.isPending}
						onClick={() => {
							setFilterValue("");
							listRecords();
						}}
					>
						Lister les records
					</Button>
					<Button
						variant="outline"
						disabled={!selected || !dimension || records.isPending}
						onClick={() =>
							records.mutate({
								domain,
								dataset: selected,
								group_by: dimension ? [dimension] : [],
								target: "live",
							})
						}
					>
						Total par dimension
					</Button>
				</div>
			) : null}
			{recordsResult?.rows ? (
				<Card>
					<CardHeader>
						<CardTitle>Records cités</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						<RecordTable
							rows={recordsResult.rows}
							onPick={(row) => {
								const value = row[grainKey];
								if (value == null) return;
								if (typeof value === "string" || typeof value === "number") {
									openFiche(String(value));
								}
							}}
						/>
						<CitationLine
							citation={recordsResult.citation}
							lineage={recordsResult.lineage}
						/>
					</CardContent>
				</Card>
			) : null}
			{lookup.isError ? (
				<p className="text-sm text-muted-foreground">
					Cette clé n’est pas dans le modèle publié.
				</p>
			) : null}
			{lookupResult?.record ? (
				<PublishedFiche
					record={lookupResult.record}
					related={lookupResult.related}
					citation={lookupResult.citation}
					lineage={lookupResult.lineage}
					identity={lookupResult.identity}
				/>
			) : null}
		</div>
	);
}
