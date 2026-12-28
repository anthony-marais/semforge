export const SERIES_FROM = "2024-11";
export const SERIES_TO = "2026-10";

export function seriesMonths(): string[] {
	const months: string[] = [];
	let year = 2024;
	let month = 11;
	while (year < 2026 || (year === 2026 && month <= 10)) {
		months.push(`${year}-${String(month).padStart(2, "0")}`);
		month += 1;
		if (month > 12) {
			month = 1;
			year += 1;
		}
	}
	return months;
}

export function periodLabel(period?: string | null): string {
	if (!period || period === "all") return "lot entier";
	if (period === "latest") return "dernier mois";
	return period;
}

export function formatParisDate(value?: string | null): string {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return new Intl.DateTimeFormat("fr-FR", {
		timeZone: "Europe/Paris",
		dateStyle: "medium",
		timeStyle: "short",
	}).format(date);
}

export function textValue(value: unknown): string {
	if (value == null) return "";
	if (typeof value === "string") return value;
	if (typeof value === "number" || typeof value === "boolean") {
		return value.toString();
	}
	return JSON.stringify(value);
}

export function truncateHash(value?: string | null, size = 12): string {
	if (!value) return "—";
	if (value.length <= size) return value;
	return `${value.slice(0, size)}…`;
}
