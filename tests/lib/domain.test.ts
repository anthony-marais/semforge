import { describe, expect, it } from "vitest";

import {
	compileDomainId,
	domainTitle,
	fallbackDomain,
	hrefWithDomain,
	resolveViewedDomain,
} from "@/lib/semforge/domain";

describe("fallbackDomain", () => {
	it("prefers the active domain, then a signed one", () => {
		expect(
			fallbackDomain([
				{ domain: "discovered_tickets", signed_version: 1 },
				{ domain: "discovered_accounts", state: "active" },
			]),
		).toBe("discovered_accounts");
		expect(
			fallbackDomain([{ domain: "discovered_tickets", signed_version: 2 }]),
		).toBe("discovered_tickets");
	});
});

describe("resolveViewedDomain", () => {
	it("keeps a requested domain that exists in the list", () => {
		expect(
			resolveViewedDomain("discovered_tickets", [
				{ domain: "discovered_accounts", state: "active" },
				{ domain: "discovered_tickets", signed_version: 1 },
			]),
		).toBe("discovered_tickets");
	});

	it("falls back when the requested domain is unknown", () => {
		expect(
			resolveViewedDomain("missing", [
				{ domain: "discovered_accounts", state: "active" },
			]),
		).toBe("discovered_accounts");
	});
});

describe("hrefWithDomain", () => {
	it("adds the viewed domain without dropping other search params", () => {
		expect(
			hrefWithDomain("/dashboard/setup?step=check", "discovered_tickets"),
		).toBe("/dashboard/setup?step=check&domain=discovered_tickets");
	});
});

describe("domainTitle", () => {
	it("returns a readable title for a discovered domain", () => {
		expect(domainTitle("discovered_orders_backup_2024", "fr")).toBe(
			"Orders backup 2024",
		);
	});
});

describe("compileDomainId", () => {
	it("uses the proposed métier name the compiler will retain", () => {
		expect(
			compileDomainId({
				id: "discovered_orders",
				name: "ventes",
				proposed_id: "ventes",
			}),
		).toBe("ventes");
		expect(
			compileDomainId({ id: "discovered_orders", name: "discovered orders" }),
		).toBe("discovered_orders");
	});
});
