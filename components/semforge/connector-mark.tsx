"use client";

import {
	Building2Icon,
	CreditCardIcon,
	DatabaseIcon,
	FileSpreadsheetIcon,
	PackageIcon,
} from "lucide-react";

const MARKS: Record<
	string,
	{ icon: typeof DatabaseIcon; title: string; detail: string }
> = {
	postgres: {
		icon: DatabaseIcon,
		title: "PostgreSQL",
		detail: "Application tables, read-only extract",
	},
	stripe: {
		icon: CreditCardIcon,
		title: "Stripe",
		detail: "Billing objects for the revenue pack",
	},
	hubspot: {
		icon: Building2Icon,
		title: "HubSpot",
		detail: "CRM companies for identity matches",
	},
	csv: {
		icon: FileSpreadsheetIcon,
		title: "CSV",
		detail: "Signed upload, one file is one stream",
	},
};

export function connectorMark(id: string) {
	return (
		MARKS[id] ?? {
			icon: PackageIcon,
			title: id,
			detail: "Registered connector",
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
	const Icon = mark.icon;
	return (
		<span
			className={
				size === "sm"
					? "inline-flex size-7 items-center justify-center rounded-md border border-border"
					: "inline-flex size-9 items-center justify-center rounded-md border border-border"
			}
		>
			<Icon className={size === "sm" ? "size-3.5" : "size-4"} />
		</span>
	);
}
