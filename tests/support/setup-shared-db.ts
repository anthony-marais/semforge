import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeEach, vi } from "vitest";

import { createMockEnv } from "./mock-env-constants";
import { truncateDb } from "./setup-db";

// Environment stubs and module mocks at module scope so they apply before imports
vi.stubEnv("NODE_ENV", "test");

// Database tests run serially against a disposable database. Set the URL
// before test modules construct Prisma clients.
const { connectionString } = JSON.parse(
	readFileSync(join(process.cwd(), ".test-db-info.json"), "utf8"),
) as { connectionString: string };
vi.stubEnv("DATABASE_URL", connectionString);
vi.stubEnv("DATABASE_SCHEMA", "public");

// Mock the env module globally for database tests
// Use a getter to dynamically return the database URL
vi.mock("@/lib/env", () => ({
	env: {
		...createMockEnv({}),
		get DATABASE_URL() {
			const databaseUrl = process.env.DATABASE_URL;
			if (!databaseUrl) {
				throw new Error("Database test URL is not configured");
			}
			return databaseUrl;
		},
	},
}));

// Allow testing server-only modules
vi.mock("server-only", () => {
	return {};
});

vi.mock("react", async (importOriginal) => {
	const testCache = <T extends (...args: unknown[]) => unknown>(func: T) =>
		func;
	const originalModule = await importOriginal<typeof import("react")>();
	return {
		...originalModule,
		cache: testCache,
	};
});

afterAll(() => {
	vi.resetAllMocks();
	// No need to clean up container - global teardown handles it
});

beforeEach(async () => {
	// The whole database is disposable, so all tests use one consistent schema.
	await truncateDb();
});

// Export for type safety
declare global {
	var __TEST_DATABASE_URL__: string | undefined;
}
