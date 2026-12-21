import { describe, expect, it } from "vitest";

import {
	CFO_CHOICE_FLAGS,
	RECETTE_CHOICE_MRR,
	recetteChoiceMrr,
	SIGNED_CHOICE_FLAGS,
} from "@/lib/marketing/recette-choice-figures";
import { RECETTE } from "@/lib/marketing/recette-figures";

describe("recette choice figures", () => {
	it("keeps the two proven recette totals", () => {
		expect(recetteChoiceMrr(SIGNED_CHOICE_FLAGS)).toBe(RECETTE.signedMrr);
		expect(recetteChoiceMrr(CFO_CHOICE_FLAGS)).toBe(RECETTE.cfoSheet);
		expect(RECETTE_CHOICE_MRR["00000"]).toBe("16 536,41 €");
		expect(RECETTE_CHOICE_MRR["11111"]).toBe("18 261,91 €");
	});
});
