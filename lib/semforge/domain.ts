export type DomainRow = {
	domain?: string;
	state?: string;
	signed_version?: number | null;
	draft_batch?: string | null;
	live_batch?: string | null;
};

export const DOMAIN_TITLES: Record<string, { en: string; fr: string }> = {};

export function compileDomainId(candidate: {
	id: string;
	name?: string;
	proposed_id?: string;
}): string {
	const raw = candidate.proposed_id || candidate.name || candidate.id;
	const slug = raw
		.toLowerCase()
		.replace(/[^a-z0-9_]+/g, "_")
		.replace(/^_+|_+$/g, "");
	const ident = slug || "d";
	const prefixed =
		ident[0] && ident[0] >= "0" && ident[0] <= "9" ? `d_${ident}` : ident;
	return prefixed.slice(0, 40);
}

export function domainTitle(
	domain: string,
	locale: "en" | "fr" = "en",
): string {
	const known = DOMAIN_TITLES[domain]?.[locale];
	if (known) return known;
	if (domain.startsWith("discovered_")) {
		const rest = domain.slice("discovered_".length).replaceAll("_", " ").trim();
		if (!rest) return domain;
		return rest.charAt(0).toUpperCase() + rest.slice(1);
	}
	if (!domain) return locale === "fr" ? "Domaine" : "Domain";
	return domain.replaceAll("_", " ");
}

export function fallbackDomain(rows: DomainRow[]): string {
	const active = rows.find((row) => row.state === "active")?.domain;
	const signed = rows.find((row) => row.signed_version)?.domain;
	return active ?? signed ?? rows[0]?.domain ?? "";
}

export function resolveViewedDomain(
	requested: string | null | undefined,
	rows: DomainRow[],
): string {
	if (
		requested &&
		(rows.length === 0 || rows.some((row) => row.domain === requested))
	) {
		return requested;
	}
	return fallbackDomain(rows);
}

export function hrefWithDomain(href: string, domain: string): string {
	const url = new URL(href, "http://semforge.local");
	if (domain) url.searchParams.set("domain", domain);
	return `${url.pathname}${url.search}`;
}
