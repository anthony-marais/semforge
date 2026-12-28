"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type Mark = {
	title: string;
	detail: string;
	family: string;
	glyph: ReactNode;
};

function Glyph({ children, label }: { children: ReactNode; label: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			aria-hidden="true"
			className="size-full"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.6"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<title>{label}</title>
			{children}
		</svg>
	);
}

const MARKS: Record<string, Mark> = {
	postgres: {
		title: "PostgreSQL",
		detail: "Tables applicatives, lecture seule",
		family: "database",
		glyph: (
			<Glyph label="PostgreSQL">
				<ellipse cx="12" cy="6" rx="7" ry="2.4" />
				<path d="M5 6v8c0 1.3 3.1 2.4 7 2.4s7-1.1 7-2.4V6" />
				<path d="M5 10c0 1.3 3.1 2.4 7 2.4s7-1.1 7-2.4" />
				<path d="M16.5 16.5c1.6.4 2.8 1.4 2.8 2.6 0 1.4-2.2 2.4-5.3 2.4" />
			</Glyph>
		),
	},
	mysql: {
		title: "MySQL",
		detail: "Tables applicatives, lecture seule",
		family: "database",
		glyph: (
			<Glyph label="MySQL">
				<ellipse cx="12" cy="7" rx="6.5" ry="2.2" />
				<path d="M5.5 7v7.5c0 1.2 2.9 2.2 6.5 2.2s6.5-1 6.5-2.2V7" />
				<path d="M8 18.5c.8 1.4 2.2 2.3 4 2.3s3.2-.9 4-2.3" />
			</Glyph>
		),
	},
	sqlserver: {
		title: "SQL Server",
		detail: "Tables applicatives, lecture seule",
		family: "database",
		glyph: (
			<Glyph label="SQL Server">
				<rect x="4" y="4" width="16" height="16" rx="2" />
				<path d="M4 9h16M4 14h16M9 9v10M15 9v10" />
			</Glyph>
		),
	},
	stripe: {
		title: "Stripe",
		detail: "Objets de facturation",
		family: "saas",
		glyph: (
			<Glyph label="Stripe">
				<rect x="3.5" y="6" width="17" height="12" rx="2" />
				<path d="M3.5 10h17" />
				<path d="M7 14.5h4" />
			</Glyph>
		),
	},
	hubspot: {
		title: "HubSpot",
		detail: "Sociétés CRM pour les rapprochements d’identité",
		family: "saas",
		glyph: (
			<Glyph label="HubSpot">
				<circle cx="12" cy="12" r="3" />
				<circle cx="12" cy="4.5" r="1.6" />
				<circle cx="19" cy="16.5" r="1.6" />
				<circle cx="5" cy="16.5" r="1.6" />
				<path d="M12 7.5v1.5M16.8 14.2l-2.2-1.2M7.2 14.2l2.2-1.2" />
			</Glyph>
		),
	},
	csv: {
		title: "CSV",
		detail: "Un fichier CSV devient un stream",
		family: "file",
		glyph: (
			<Glyph label="CSV">
				<path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5Z" />
				<path d="M14 3.5V8h4.5" />
				<path d="M8 12h8M8 15.5h8M8 19h5" />
			</Glyph>
		),
	},
	excel: {
		title: "Excel",
		detail: "Chaque feuille du classeur devient un stream",
		family: "file",
		glyph: (
			<Glyph label="Excel">
				<rect x="4" y="4" width="16" height="16" rx="1.5" />
				<path d="M4 9h16M4 14h16M10 4v16M15 4v16" />
			</Glyph>
		),
	},
	s3: {
		title: "S3",
		detail: "Objets CSV, Excel ou Parquet dans un bucket",
		family: "file",
		glyph: (
			<Glyph label="S3">
				<path d="M5 8.5 12 5l7 3.5v7L12 19l-7-3.5v-7Z" />
				<path d="M5 8.5 12 12l7-3.5M12 12v7" />
			</Glyph>
		),
	},
	parquet: {
		title: "Parquet",
		detail: "Fichier tabulaire",
		family: "warehouse",
		glyph: (
			<Glyph label="Parquet">
				<path d="M5 6h14v3H5zM5 11h14v3H5zM5 16h14v3H5z" />
			</Glyph>
		),
	},
	documents: {
		title: "Documents",
		detail: "PDF, pages et tickets pour le RAG cité",
		family: "document",
		glyph: (
			<Glyph label="Documents">
				<path d="M8 4h6l4 4v12H8a1.5 1.5 0 0 1-1.5-1.5V5.5A1.5 1.5 0 0 1 8 4Z" />
				<path d="M14 4v4h4" />
				<path d="M6 8H5.5A1.5 1.5 0 0 0 4 9.5v10A1.5 1.5 0 0 0 5.5 21H15" />
			</Glyph>
		),
	},
	jdbc: {
		title: "JDBC",
		detail: "URL postgresql, mysql ou sqlserver",
		family: "generic",
		glyph: (
			<Glyph label="JDBC">
				<path d="M8 8V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V8" />
				<rect x="6" y="8" width="12" height="8" rx="1.5" />
				<path d="M9 16v3M15 16v3M12 16v4" />
			</Glyph>
		),
	},
	rest: {
		title: "REST",
		detail: "Streams déclarés ou chemins GET OpenAPI",
		family: "generic",
		glyph: (
			<Glyph label="REST">
				<circle cx="12" cy="12" r="8" />
				<path d="M4 12h16M12 4c2.4 2.6 2.4 13.4 0 16M12 4c-2.4 2.6-2.4 13.4 0 16" />
			</Glyph>
		),
	},
};

const PACK_MARKS: Record<string, { title: string; glyph: ReactNode }> = {
	saas_revenue: {
		title: "SaaS revenue",
		glyph: (
			<Glyph label="SaaS revenue">
				<path d="M4 16.5 9 11l3.5 3.5L20 7" />
				<path d="M14 7h6v6" />
			</Glyph>
		),
	},
	ops_health: {
		title: "Ops health",
		glyph: (
			<Glyph label="Ops health">
				<path d="M3.5 12h3l2-5 3 10 2-5h5.5" />
			</Glyph>
		),
	},
};

export const FAMILY_LABELS: Record<string, string> = {
	database: "Bases",
	warehouse: "Entrepôts",
	saas: "SaaS",
	file: "Fichiers",
	document: "Documents",
	generic: "Générique",
};

export function connectorMark(id: string) {
	return (
		MARKS[id] ?? {
			title: id,
			detail: "Connecteur enregistré",
			family: "generic",
			glyph: (
				<Glyph label={id}>
					<rect x="5" y="5" width="14" height="14" rx="2" />
				</Glyph>
			),
		}
	);
}

export function ConnectorMark({
	id,
	size = "md",
}: {
	id: string;
	size?: "sm" | "md";
}) {
	const mark = connectorMark(id);
	return (
		<span
			className={cn(
				"inline-flex items-center justify-center rounded-md border border-border bg-muted/40 text-foreground",
				size === "sm" ? "size-7 p-1" : "size-9 p-1.5",
			)}
		>
			{mark.glyph}
		</span>
	);
}

export function PackMark({
	id,
	size = "md",
}: {
	id: string;
	size?: "sm" | "md";
}) {
	const mark = PACK_MARKS[id] ?? {
		title: id,
		glyph: (
			<Glyph label={id}>
				<rect x="5" y="5" width="14" height="14" rx="2" />
			</Glyph>
		),
	};
	return (
		<span
			className={cn(
				"inline-flex items-center justify-center rounded-md border border-border bg-muted/40 text-foreground",
				size === "sm" ? "size-7 p-1" : "size-9 p-1.5",
			)}
		>
			{mark.glyph}
		</span>
	);
}
