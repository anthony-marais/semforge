"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { textValue } from "@/lib/semforge/months";

export type PublishedRecord = Record<string, unknown>;

export type RelatedLink = {
	concept?: string;
	dataset?: string;
	relation?: string;
	identity?: string;
	rows?: PublishedRecord[];
};

export type PublishedLineage = {
	stream?: string;
	model?: string;
	version?: number;
	source?: { stream?: string } | null;
};

export type PublishedCitation = {
	version?: string;
};

function columnsOf(rows: PublishedRecord[]): string[] {
	const seen = new Set<string>();
	const columns: string[] = [];
	for (const row of rows) {
		for (const key of Object.keys(row)) {
			if (seen.has(key)) continue;
			seen.add(key);
			columns.push(key);
		}
	}
	return columns;
}

export function RecordTable({
	rows,
	onPick,
	pickLabel,
}: {
	rows: PublishedRecord[];
	onPick?: (row: PublishedRecord) => void;
	pickLabel?: string;
}) {
	const columns = columnsOf(rows);
	if (rows.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">Aucun record publié.</p>
		);
	}
	return (
		<Table>
			<TableHeader>
				<TableRow>
					{columns.map((column) => (
						<TableHead key={column}>{column}</TableHead>
					))}
					{onPick ? <TableHead>Fiche</TableHead> : null}
				</TableRow>
			</TableHeader>
			<TableBody>
				{rows.map((row, index) => (
					<TableRow key={index}>
						{columns.map((column) => (
							<TableCell key={column}>{textValue(row[column])}</TableCell>
						))}
						{onPick ? (
							<TableCell>
								<Button size="sm" variant="outline" onClick={() => onPick(row)}>
									{pickLabel ?? "Ouvrir"}
								</Button>
							</TableCell>
						) : null}
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}

export function PropertyTable({ record }: { record: PublishedRecord }) {
	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Propriété</TableHead>
					<TableHead>Valeur</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{Object.entries(record).map(([key, value]) => (
					<TableRow key={key}>
						<TableCell>{key}</TableCell>
						<TableCell>{textValue(value)}</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}

export function CitationLine({
	citation,
	lineage,
}: {
	citation?: PublishedCitation;
	lineage?: PublishedLineage;
}) {
	const source = lineage?.source?.stream ?? lineage?.stream;
	return (
		<div className="space-y-1 text-sm">
			<p>Citation {citation?.version ?? "—"}</p>
			<p className="text-muted-foreground">
				Lignée {source ?? "source"} → {lineage?.model ?? "modèle"} v
				{lineage?.version ?? "—"}
			</p>
		</div>
	);
}

export function RelatedLinks({ related }: { related?: RelatedLink[] }) {
	const items = related ?? [];
	if (items.length === 0) {
		return <p className="text-sm text-muted-foreground">Aucun lien publié.</p>;
	}
	return (
		<div className="space-y-3">
			{items.map((item) => (
				<div key={`${item.concept}-${item.dataset}`} className="space-y-2">
					<p className="text-sm font-medium">
						{item.concept ?? item.dataset} · {item.rows?.length ?? 0} liens ·
						identité {item.identity ?? "unresolved"}
					</p>
					<RecordTable rows={item.rows ?? []} />
				</div>
			))}
		</div>
	);
}

export function PublishedFiche({
	title,
	record,
	related,
	citation,
	lineage,
	identity,
}: {
	title?: string;
	record: PublishedRecord;
	related?: RelatedLink[];
	citation?: PublishedCitation;
	lineage?: PublishedLineage;
	identity?: string;
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>{title ?? "Fiche citée"}</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<PropertyTable record={record} />
				<p className="text-sm text-muted-foreground">
					Identité {identity ?? "unresolved"} — aucune fusion Gold.
				</p>
				<RelatedLinks related={related} />
				<CitationLine citation={citation} lineage={lineage} />
			</CardContent>
		</Card>
	);
}
