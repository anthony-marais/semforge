/**
 * Marketing locales. English lives at the root (`/pricing`), French under
 * `/fr` (`/fr/pricing`). Only the pages in `TRANSLATED_PATHS` exist in
 * French; every other link from a French page falls back to English.
 */
export const MARKETING_LOCALES = ["en", "fr"] as const;

export type MarketingLocale = (typeof MARKETING_LOCALES)[number];

export const DEFAULT_LOCALE: MarketingLocale = "en";

/** Locale-neutral paths (the English URL) that have a French page. */
export const TRANSLATED_PATHS = [
	"/",
	"/pricing",
	"/contact",
	"/security",
	"/concepts",
	"/saas",
	"/about",
	"/design-partners",
	"/legal/privacy",
	"/legal/terms",
	"/legal/cookies",
] as const;

export type Localized<T> = Record<MarketingLocale, T>;

export function isTranslatedPath(path: string): boolean {
	return (TRANSLATED_PATHS as readonly string[]).includes(path);
}

export function localeFromPathname(pathname: string | null): MarketingLocale {
	return pathname === "/fr" || pathname?.startsWith("/fr/") ? "fr" : "en";
}

/** `/fr/pricing` → `/pricing`; English paths are returned as they are. */
export function stripLocale(pathname: string): string {
	if (pathname === "/fr") return "/";
	return pathname.startsWith("/fr/") ? pathname.slice(3) : pathname;
}

/** The URL of a locale-neutral path in `locale`. */
export function localePath(path: string, locale: MarketingLocale): string {
	if (locale === "en") return path;
	return path === "/" ? "/fr" : `/fr${path}`;
}

/**
 * Rewrites an internal link for `locale`, keeping its query and hash.
 * Untranslated pages, external URLs, and bare anchors are left alone.
 */
export function localizeHref(href: string, locale: MarketingLocale): string {
	if (locale === "en" || !href.startsWith("/") || href.startsWith("//")) {
		return href;
	}
	const index = href.search(/[?#]/);
	const path = index === -1 ? href : href.slice(0, index);
	const rest = index === -1 ? "" : href.slice(index);
	if (!isTranslatedPath(path)) return href;
	return `${localePath(path, locale)}${rest}`;
}
