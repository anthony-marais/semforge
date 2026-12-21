/**
 * March 2025 MRR for every signed/CFO choice combination on the recette rows.
 * Computed offline with counted_mrr / oracle_month in recette/editeur-saas/generate.py
 * without rewriting expected_mrr.json. Keys are five CFO flags:
 * annual, discount, trial, paused, FX. Unpaid is identical in both sets.
 *
 * Signed defaults 00000 → 16 536,41 €
 * CFO sheet     11111 → 18 261,91 €
 */
export const RECETTE_CHOICE_MRR = {
	"00000": "16 536,41 €",
	"00001": "16 578,21 €",
	"00010": "16 536,41 €",
	"00011": "16 578,21 €",
	"00100": "18 597,41 €",
	"00101": "18 639,21 €",
	"00110": "18 597,41 €",
	"00111": "18 639,21 €",
	"01000": "17 049,11 €",
	"01001": "17 090,91 €",
	"01010": "17 049,11 €",
	"01011": "17 090,91 €",
	"01100": "19 110,11 €",
	"01101": "19 151,91 €",
	"01110": "19 110,11 €",
	"01111": "19 151,91 €",
	"10000": "15 727,71 €",
	"10001": "15 727,71 €",
	"10010": "15 727,71 €",
	"10011": "15 727,71 €",
	"10100": "17 788,71 €",
	"10101": "17 788,71 €",
	"10110": "17 788,71 €",
	"10111": "17 788,71 €",
	"11000": "16 200,91 €",
	"11001": "16 200,91 €",
	"11010": "16 200,91 €",
	"11011": "16 200,91 €",
	"11100": "18 261,91 €",
	"11101": "18 261,91 €",
	"11110": "18 261,91 €",
	"11111": "18 261,91 €",
} as const;

export type RecetteChoiceKey = keyof typeof RECETTE_CHOICE_MRR;

export type RecetteChoiceFlags = {
	annual: boolean;
	discount: boolean;
	trial: boolean;
	paused: boolean;
	fx: boolean;
};

export const SIGNED_CHOICE_FLAGS: RecetteChoiceFlags = {
	annual: false,
	discount: false,
	trial: false,
	paused: false,
	fx: false,
};

export const CFO_CHOICE_FLAGS: RecetteChoiceFlags = {
	annual: true,
	discount: true,
	trial: true,
	paused: true,
	fx: true,
};

export function recetteChoiceKey(flags: RecetteChoiceFlags): RecetteChoiceKey {
	return `${Number(flags.annual)}${Number(flags.discount)}${Number(flags.trial)}${Number(flags.paused)}${Number(flags.fx)}` as RecetteChoiceKey;
}

export function recetteChoiceMrr(flags: RecetteChoiceFlags): string {
	return RECETTE_CHOICE_MRR[recetteChoiceKey(flags)];
}

export function isSignedChoiceSet(flags: RecetteChoiceFlags): boolean {
	return recetteChoiceKey(flags) === "00000";
}

export function isCfoChoiceSet(flags: RecetteChoiceFlags): boolean {
	return recetteChoiceKey(flags) === "11111";
}
