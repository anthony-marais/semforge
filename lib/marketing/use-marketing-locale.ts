"use client";

import { usePathname } from "@/hooks/use-app-navigation";

import { localeFromPathname, type MarketingLocale } from "./i18n";

/** Locale of the current marketing page, from its URL (`/fr/...` is French). */
export function useMarketingLocale(): MarketingLocale {
	return localeFromPathname(usePathname());
}
