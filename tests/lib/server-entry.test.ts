import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	fetch: vi.fn(),
	initializeSentry: vi.fn(),
	reportServerError: vi.fn(),
}));

vi.mock("@tanstack/react-start/server-entry", () => ({
	default: { fetch: mocks.fetch },
	createServerEntry: (entry: unknown) => entry,
}));

vi.mock("@/lib/sentry/server", () => ({
	initializeSentry: mocks.initializeSentry,
	reportServerError: mocks.reportServerError,
}));

import server from "@/src/server";

describe.sequential("server entry", () => {
	beforeEach(() => {
		mocks.fetch.mockReset();
		mocks.reportServerError.mockReset();
	});

	it("does not report a request canceled by the client", async () => {
		const controller = new AbortController();
		const request = new Request("https://example.com/", {
			signal: controller.signal,
		});
		controller.abort();
		const error = new Error("aborted");
		mocks.fetch.mockRejectedValue(error);

		await expect(server.fetch(request)).rejects.toBe(error);

		expect(mocks.reportServerError).not.toHaveBeenCalled();
	});

	it("reports and rethrows a genuine server error", async () => {
		const error = new Error("render failed");
		mocks.fetch.mockRejectedValue(error);
		const request = new Request("https://example.com/");

		await expect(server.fetch(request)).rejects.toBe(error);
		expect(mocks.reportServerError).toHaveBeenCalledExactlyOnceWith(error);
	});
});
