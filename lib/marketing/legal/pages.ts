import { allLegalPages } from "content-collections";

import type { MarketingLocale } from "@/lib/marketing/i18n";

export async function getAllLegalPages() {
	const seen = new Set<string>();
	return allLegalPages.filter((page) => {
		if (seen.has(page.path)) return false;
		seen.add(page.path);
		return true;
	});
}

export function legalPagePath(slug: string, locale: MarketingLocale): string {
	return locale === "fr" ? `fr/${slug}` : slug;
}

export async function getLegalPageBySlug(
	slug: string,
	locale: MarketingLocale = "en",
) {
	const path = legalPagePath(slug, locale);
	return allLegalPages.find((page) => page.path === path);
}
