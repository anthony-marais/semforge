// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EXPECTED_ACCOUNT_HEADER } from "@/lib/auth/account-scope";

beforeEach(() => vi.resetModules());
afterEach(() => {
	vi.unstubAllGlobals();
	document.documentElement.removeAttribute("data-auth-account");
});

describe("document-scoped auth requests", { concurrent: false }, () => {
	it("pins the original account even if a refresh discovers another account", async () => {
		const { getAccountScopeHeaders } =
			await import("@/lib/auth/account-scope-client");
		document.documentElement.setAttribute("data-auth-account", "first-user");
		expect(getAccountScopeHeaders()).toEqual({
			[EXPECTED_ACCOUNT_HEADER]: "first-user",
		});
		document.documentElement.setAttribute("data-auth-account", "second-user");
		expect(getAccountScopeHeaders()).toEqual({
			[EXPECTED_ACCOUNT_HEADER]: "first-user",
		});
	});
	it("pins anonymous documents too", async () => {
		const { getAccountScopeHeaders } =
			await import("@/lib/auth/account-scope-client");
		document.documentElement.setAttribute("data-auth-account", "anonymous");
		expect(getAccountScopeHeaders()).toEqual({
			[EXPECTED_ACCOUNT_HEADER]: "anonymous",
		});
	});
	it("preserves headers and cancellation while attaching the expected identity", async () => {
		const { withAccountScope } =
			await import("@/lib/auth/account-scope-client");
		document.documentElement.setAttribute("data-auth-account", "user-id");
		const caller = new AbortController();
		const options = withAccountScope(
			new Request(`${window.location.origin}/api/auth/update-user`, {
				headers: { "x-original": "kept" },
			}),
			{
				headers: { "x-captcha-response": "test-captcha" },
				signal: caller.signal,
			},
		);
		const headers = new Headers(options.headers);
		expect(headers.get(EXPECTED_ACCOUNT_HEADER)).toBe("user-id");
		expect(headers.get("x-captcha-response")).toBe("test-captcha");
		expect(headers.get("x-original")).toBe("kept");
		expect(options.signal).toBe(caller.signal);
	});
	it("never adds the account header to third-party requests", async () => {
		const { withAccountScope } =
			await import("@/lib/auth/account-scope-client");
		document.documentElement.setAttribute(
			"data-auth-account",
			"private-user-id",
		);
		expect(
			new Headers(withAccountScope("https://external.example").headers).has(
				EXPECTED_ACCOUNT_HEADER,
			),
		).toBe(false);
	});
	it("does not retain identity across server requests", async () => {
		const { getAccountScopeHeaders } =
			await import("@/lib/auth/account-scope-client");
		vi.stubGlobal("document", undefined);
		expect(getAccountScopeHeaders()).toEqual({});
		expect(getAccountScopeHeaders()).toEqual({});
	});
});
