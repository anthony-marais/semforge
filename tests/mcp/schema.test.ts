import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
	getDatabaseSummary,
	getDatabaseWorkflow,
	parsePrismaSchema,
} from "../../mcp/database";

const projectRoot = resolve(__dirname, "../..");

describe("Prisma MCP database adapter", () => {
	it("parses the shipped schema instead of relying on hard-coded models", async () => {
		const schema = await readFile(
			resolve(projectRoot, "prisma/schema.prisma"),
			"utf8",
		);
		const parsed = parsePrismaSchema(schema);
		const member = parsed.models.find((model) => model.name === "Member");
		const modelDeclarations = [...schema.matchAll(/^model\s+/gm)].length;
		const enumDeclarations = [...schema.matchAll(/^enum\s+/gm)].length;
		const modelAttributeDeclarations = [...schema.matchAll(/^\s+@@\w+/gm)]
			.length;

		expect(parsed.models).toHaveLength(modelDeclarations);
		expect(parsed.enums).toHaveLength(enumDeclarations);
		expect(
			parsed.models.reduce(
				(total, model) => total + model.attributes.length,
				0,
			),
		).toBe(modelAttributeDeclarations);
		expect(parsed.models.map((model) => model.name)).toContain("User");
		expect(parsed.models.map((model) => model.name)).toContain("Organization");
		expect(member?.fields.map((field) => field.name)).toContain(
			"organizationId",
		);
		expect(member?.attributes).toContain(
			'@@unique([userId, organizationId], map: "member_user_org_idx")',
		);
		expect(
			parsed.enums.find((item) => item.name === "MemberRole")?.values,
		).toEqual(expect.arrayContaining(["owner", "admin", "member"]));
	});

	it("summarizes checked-in schema and migrations", async () => {
		const summary = await getDatabaseSummary(projectRoot);

		expect(summary.orm).toBe("Prisma");
		expect(summary.models.length).toBeGreaterThan(10);
		expect(summary.migrations.length).toBeGreaterThan(0);
		expect(summary.migrationMetadata).toContain(
			"prisma/migrations/migration_lock.toml",
		);
		expect(
			summary.migrations.every((path) => path.endsWith("/migration.sql")),
		).toBe(true);
	});

	it("distinguishes local schema changes from production deployment", () => {
		const changeSchema = getDatabaseWorkflow("change-schema");
		const production = getDatabaseWorkflow("apply-production");

		expect(changeSchema.steps.join(" ")).toContain("db:migrate:dev");
		expect(production.steps.join(" ")).toContain("db:migrate");
		expect(production.steps.join(" ")).not.toContain("db:migrate:dev");
	});

	it("only recommends package scripts that the repository ships", async () => {
		const packageJson = JSON.parse(
			await readFile(resolve(projectRoot, "package.json"), "utf8"),
		) as { scripts: Record<string, string> };
		const availableScripts = new Set(Object.keys(packageJson.scripts));

		for (const workflow of [
			"apply-production",
			"change-schema",
			"inspect-data",
			"prototype",
		] as const) {
			const commands = getDatabaseWorkflow(workflow).steps.flatMap((step) =>
				[...step.matchAll(/npm run ([\w:-]+)/g)].map((match) => match[1]),
			);

			expect(commands.length).toBeGreaterThan(0);
			expect(
				commands.every((command) => command && availableScripts.has(command)),
			).toBe(true);
		}
	});
});
