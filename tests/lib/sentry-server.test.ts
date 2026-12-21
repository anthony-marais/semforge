import { beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({
	getClient: vi.fn(),
	init: vi.fn(),
	captureException: vi.fn(),
}));

vi.mock("@sentry/node", () => sentry);
vi.mock("@/lib/env", () => ({
	env: {
		NODE_ENV: "production",
		NEXT_PUBLIC_SENTRY_DSN: "https://public@example.ingest.sentry.io/1",
	},
}));

import { initializeSentry, reportServerError } from "@/lib/sentry/server";

describe("server error reporting", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		sentry.getClient.mockReturnValue(undefined);
	});

	it("initializes Sentry with the configured DSN and expected-error filter", () => {
		initializeSentry();
		expect(sentry.init).toHaveBeenCalledOnce();
		expect(sentry.init).toHaveBeenCalledWith(
			expect.objectContaining({
				dsn: "https://public@example.ingest.sentry.io/1",
				environment: "production",
				enableLogs: false,
				beforeSend: expect.any(Function),
			}),
		);
	});

	it("captures unexpected server errors once a client is active", () => {
		sentry.getClient.mockReturnValue({});
		const error = new Error("Unexpected failure");
		reportServerError(error);
		expect(sentry.captureException).toHaveBeenCalledExactlyOnceWith(error);
	});
});
