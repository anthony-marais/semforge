import { afterEach, describe, expect, it, vi } from "vitest";

import { clearBrowserSessionData } from "@/lib/auth/clear-browser-session-data";

function storage() {
	const values = new Map<string, string>([
		["theme", "dark"],
		["saas-theme", "light"],
		["marketing-theme", "system"],
		["cookie_consent", "accepted"],
		["private-draft", "private"],
	]);
	return {
		values,
		getItem: vi.fn((key: string) => values.get(key) ?? null),
		clear: vi.fn(() => values.clear()),
		setItem: vi.fn((key: string, value: string) => values.set(key, value)),
	};
}
afterEach(() => vi.unstubAllGlobals());
describe("storage-safe session cleanup", { concurrent: false }, () => {
	it("preserves configured themes and cookie consent but removes private data", () => {
		const local = storage();
		const session = storage();
		vi.stubGlobal("window", { localStorage: local, sessionStorage: session });
		clearBrowserSessionData();
		expect(local.values.has("private-draft")).toBe(false);
		expect(local.values.get("saas-theme")).toBe("light");
		expect(local.values.get("marketing-theme")).toBe("system");
		expect(local.values.get("cookie_consent")).toBe("accepted");
		expect(session.values.size).toBe(0);
	});
	it("continues with session storage when local storage access is blocked", () => {
		const session = storage();
		vi.stubGlobal("window", {
			get localStorage() {
				throw new Error("Blocked");
			},
			sessionStorage: session,
		});
		expect(clearBrowserSessionData).not.toThrow();
		expect(session.clear).toHaveBeenCalledOnce();
	});
	it("still clears storage when preference reads throw", () => {
		const local = storage();
		const session = storage();
		local.getItem.mockImplementation(() => {
			throw new Error("Blocked read");
		});
		vi.stubGlobal("window", { localStorage: local, sessionStorage: session });
		expect(clearBrowserSessionData).not.toThrow();
		expect(local.clear).toHaveBeenCalledOnce();
		expect(session.clear).toHaveBeenCalledOnce();
	});
	it("continues when clear or preference restoration throws", () => {
		const local = storage();
		const session = storage();
		local.clear.mockImplementation(() => {
			throw new Error("Read-only");
		});
		local.setItem.mockImplementationOnce(() => {
			throw new Error("Quota");
		});
		vi.stubGlobal("window", { localStorage: local, sessionStorage: session });
		expect(clearBrowserSessionData).not.toThrow();
		expect(local.setItem).toHaveBeenCalledTimes(4);
		expect(session.clear).toHaveBeenCalledOnce();
	});
	it("is safe without a browser", () => {
		vi.stubGlobal("window", undefined);
		expect(clearBrowserSessionData).not.toThrow();
	});
});
