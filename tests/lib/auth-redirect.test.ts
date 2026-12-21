import { describe, expect, it } from "vitest";

import {
	getAuthPagePath,
	getAuthRedirectPath,
	getSafeRedirectPath,
	getValidInvitationId,
} from "@/lib/auth/redirect";

const invitationId = "10000000-0000-4000-8000-000000000001";

describe("auth page destinations", () => {
	it("keeps internal paths, query strings and fragments through recovery", () => {
		const path = getAuthPagePath("/auth/reset-password", {
			redirectTo: "/dashboard/settings?tab=security#sessions",
		});
		expect(
			new URL(path, "https://app.invalid").searchParams.get("redirectTo"),
		).toBe("/dashboard/settings?tab=security#sessions");
	});
	it("recovers invitation context from the destination", () => {
		const path = getAuthPagePath("/auth/sign-in", {
			redirectTo: `/dashboard/organization-invitation/${invitationId}`,
		});
		expect(
			new URL(path, "https://app.invalid").searchParams.get("invitationId"),
		).toBe(invitationId);
	});
	it.each([
		"https://evil.example",
		"//evil.example",
		"/\\\\evil.example",
		"javascript:alert(1)",
	])("does not propagate an unsafe destination %s", (redirectTo) => {
		expect(
			new URL(
				getAuthPagePath("/auth/sign-in", { redirectTo }),
				"https://app.invalid",
			).searchParams.get("redirectTo"),
		).toBe("/dashboard");
	});
});

describe("getSafeRedirectPath", () => {
	it.each([
		["https://example.com/account", "/dashboard"],
		["//example.com/account", "/dashboard"],
		["javascript:alert(1)", "/dashboard"],
		["dashboard", "/dashboard"],
		["/%", "/dashboard"],
	])("rejects unsafe redirect %s", (redirectTo, expected) => {
		expect(getSafeRedirectPath(redirectTo, "/dashboard")).toBe(expected);
	});

	it.each([
		["/dashboard", "/dashboard"],
		["/dashboard/settings?tab=security", "/dashboard/settings?tab=security"],
		["/dashboard#billing", "/dashboard#billing"],
	])("accepts internal redirect %s", (redirectTo, expected) => {
		expect(getSafeRedirectPath(redirectTo)).toBe(expected);
	});

	it("uses a safe root fallback when both values are unsafe", () => {
		expect(getSafeRedirectPath("https://example.com", "//example.com")).toBe(
			"/",
		);
	});
});

describe("invitation redirects", () => {
	it("accepts UUID invitation identifiers", () => {
		expect(getValidInvitationId(invitationId)).toBe(invitationId);
		expect(
			getAuthRedirectPath({
				invitationId,
				redirectTo: "/dashboard/settings",
			}),
		).toBe(`/dashboard/organization-invitation/${invitationId}`);
	});

	it.each(["not-a-uuid", "../settings", "", null])(
		"rejects invalid invitation identifier %s",
		(value) => {
			expect(getValidInvitationId(value)).toBeNull();
			expect(
				getAuthRedirectPath({
					invitationId: value,
					redirectTo: "/dashboard/settings",
				}),
			).toBe("/dashboard/settings");
		},
	);
});
