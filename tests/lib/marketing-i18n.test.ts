import { describe, expect, it } from "vitest";

import {
	localeFromPathname,
	localePath,
	localizeHref,
	stripLocale,
} from "@/lib/marketing/i18n";

describe("marketing i18n", () => {
	it("reads French from the /fr prefix", () => {
		expect(localeFromPathname("/")).toBe("en");
		expect(localeFromPathname("/pricing")).toBe("en");
		expect(localeFromPathname("/fr")).toBe("fr");
		expect(localeFromPathname("/fr/pricing")).toBe("fr");
	});

	it("rewrites translated paths and leaves the rest alone", () => {
		expect(localePath("/", "fr")).toBe("/fr");
		expect(stripLocale("/fr/saas")).toBe("/saas");
		expect(localizeHref("/pricing", "fr")).toBe("/fr/pricing");
		expect(localizeHref("/#path", "fr")).toBe("/fr#path");
		expect(localizeHref("/about", "fr")).toBe("/fr/about");
		expect(localizeHref("/pricing", "en")).toBe("/pricing");
		expect(localizeHref("/legal/privacy", "fr")).toBe("/fr/legal/privacy");
		expect(localizeHref("/legal/cookies", "fr")).toBe("/fr/legal/cookies");
	});
});
