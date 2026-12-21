import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { setupDockerTestDb } from "./setup-db";

let globalTestContainer: Awaited<ReturnType<typeof setupDockerTestDb>> | null =
	null;

const TEST_DB_INFO_FILE = join(process.cwd(), ".test-db-info.json");

export async function setup() {
	const externalUrl = process.env.TEST_DATABASE_URL;
	if (externalUrl) {
		const databaseName = new URL(externalUrl).pathname.slice(1);
		if (!/(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(databaseName)) {
			throw new Error(
				"TEST_DATABASE_URL must point to a database with test or qa in its name",
			);
		}
	} else {
		// Default to a disposable PostgreSQL container.
		globalTestContainer = await setupDockerTestDb();
	}

	const connectionString = externalUrl ?? globalTestContainer!.connectionString;

	// Store the connection string in a file that tests can read
	const dbInfo = {
		connectionString,
		containerId: globalTestContainer?.container.getId(),
	};

	writeFileSync(TEST_DB_INFO_FILE, JSON.stringify(dbInfo, null, 2));

	// Also store in global variables as backup
	globalThis.__TEST_DATABASE_URL__ = connectionString;
	globalThis.__TEST_DATABASE_CONTAINER__ = globalTestContainer ?? undefined;
}

export async function teardown() {
	if (globalTestContainer) {
		// Close the database connection
		if (globalTestContainer.client) {
			await (
				globalTestContainer.client as unknown as { end: () => Promise<void> }
			).end();
		}

		// Stop the container
		if (globalTestContainer.container) {
			await globalTestContainer.container.stop();
		}

		globalTestContainer = null;
	}

	// Clean up global variables
	globalThis.__TEST_DATABASE_URL__ = undefined;
	globalThis.__TEST_DATABASE_CONTAINER__ = undefined;

	// Clean up the info file
	try {
		const { unlinkSync } = await import("node:fs");
		unlinkSync(TEST_DB_INFO_FILE);
	} catch {
		// File might not exist, ignore
	}
}

// Export for type safety
declare global {
	var __TEST_DATABASE_URL__: string | undefined;
	var __TEST_DATABASE_CONTAINER__:
		| Awaited<ReturnType<typeof setupDockerTestDb>>
		| undefined;
}
