import { describe, expect, it } from "vitest";

import {
	domainTitle,
	fallbackDomain,
	hrefWithDomain,
	resolveViewedDomain,
} from "@/lib/semforge/domain";

describe("fallbackDomain", () => {
	it("prefers the active domain, then a signed one", () => {
		expect(
			fallbackDomain([
				{ domain: "ops_health", signed_version: 1 },
				{ domain: "saas_revenue", state: "active" },
			]),
		).toBe("saas_revenue");
		expect(fallbackDomain([{ domain: "ops_health", signed_version: 2 }])).toBe(
			"ops_health",
		);
	});
});

describe("resolveViewedDomain", () => {
	it("keeps a requested domain that exists in the list", () => {
		expect(
			resolveViewedDomain("ops_health", [
				{ domain: "saas_revenue", state: "active" },
				{ domain: "ops_health", signed_version: 1 },
			]),
		).toBe("ops_health");
	});

	it("falls back when the requested domain is unknown", () => {
		expect(
			resolveViewedDomain("missing", [
				{ domain: "saas_revenue", state: "active" },
			]),
		).toBe("saas_revenue");
	});
});

describe("hrefWithDomain", () => {
	it("adds the viewed domain without dropping other search params", () => {
		expect(hrefWithDomain("/dashboard/setup?step=check", "ops_health")).toBe(
			"/dashboard/setup?step=check&domain=ops_health",
		);
	});
});

describe("domainTitle", () => {
	it("returns the business name of a known domain", () => {
		expect(domainTitle("saas_revenue")).toBe("Revenue");
		expect(domainTitle("ops_health", "fr")).toBe("Opérations");
		expect(domainTitle("discovered_orders_backup_2024", "fr")).toBe(
			"Orders backup 2024",
		);
	});
});
