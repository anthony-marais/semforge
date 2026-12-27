import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";

/**
 * Synthetic recette figures (éditeur SaaS). Not a customer production signature.
 * Signed MRR: recette/editeur-saas/expected_mrr.json
 * Stripe MRR: recette/editeur-saas/expected_mrr_stripe.json
 */
export const RECETTE = {
	period: "2025-03",
	signedMrr: "16 536,41 €",
	stripeMrr: "14 193,24 €",
	cfoSheet: "18 261,91 €",
	signedMrrValue: 16536.41,
	stripeMrrValue: 14193.24,
	cfoSheetValue: 18261.91,
	gap: "2 343,17 €",
	arr: "198 436,92 €",
	paying: "57",
	opening: "7 783,43 €",
	newMrr: "8 752,98 €",
	citation: "mrr@1",
	series: [
		1939, 4044.9, 4977, 7783.43, 16536.41, 18869.64, 20770.24, 23234.21,
		24044.51, 27058.21, 28474.44, 31789.21, 34052.54, 35092.48, 34944.81,
		35949.31, 57448.41, 58029.54, 60621.21, 63149.84, 63307.84, 63473.84,
		63473.84, 63696.59,
	],
	signedIndex: 4,
} as const;

export const RECETTE_CAPTION: Localized<string> = {
	en: "Synthetic recette dataset · March 2025 · not a customer signature",
	fr: "Jeu de recette synthétique · mars 2025 · pas une signature client",
};

export function recetteCaption(locale: MarketingLocale): string {
	return RECETTE_CAPTION[locale];
}
