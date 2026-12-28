export type DomainRow = {
	domain?: string;
	state?: string;
	signed_version?: number | null;
	draft_batch?: string | null;
	live_batch?: string | null;
};

export const DOMAIN_TITLES: Record<string, { en: string; fr: string }> = {
	saas_revenue: { en: "Revenue", fr: "Revenus" },
	ops_health: { en: "Operations", fr: "Opérations" },
};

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
	return domain;
}

export function fallbackDomain(rows: DomainRow[]): string {
	const active = rows.find((row) => row.state === "active")?.domain;
	const signed = rows.find((row) => row.signed_version)?.domain;
	return active ?? signed ?? rows[0]?.domain ?? "saas_revenue";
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
	url.searchParams.set("domain", domain);
	return `${url.pathname}${url.search}`;
}
