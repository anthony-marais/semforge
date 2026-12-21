#!/usr/bin/env node

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { findProjectRoot } from "./repository.js";
import { createSemforgeMcpServer } from "./server.js";

async function main(): Promise<void> {
	const moduleDirectory = fileURLToPath(new URL(".", import.meta.url));
	const projectRoot = findProjectRoot([
		process.cwd(),
		resolve(moduleDirectory, "../.."),
		resolve(moduleDirectory, ".."),
	]);
	const server = createSemforgeMcpServer(projectRoot);
	const transport = new StdioServerTransport();

	await server.connect(transport);
	console.error("Semforge MCP server running on stdio.");
}

main().catch((error: unknown) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error(`Semforge MCP server failed: ${message}`);
	process.exit(1);
});
