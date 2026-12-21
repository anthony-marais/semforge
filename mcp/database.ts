import { listKnownFiles, readKnownFile } from "./repository.js";

const SCHEMA_PATH = "prisma/schema.prisma";
const MIGRATIONS_PATH = "prisma/migrations";
const MIGRATION_METADATA_PATHS = [
	"prisma/migrations/migration_lock.toml",
] as const;

export type DatabaseWorkflow =
	| "apply-production"
	| "change-schema"
	| "inspect-data"
	| "prototype";

export interface PrismaEnum {
	name: string;
	values: string[];
}

export interface PrismaField {
	name: string;
	type: string;
	attributes: string;
}

export interface PrismaModel {
	name: string;
	fields: PrismaField[];
	attributes: string[];
}

export interface DatabaseSummary {
	orm: "Prisma";
	schemaFiles: string[];
	models: PrismaModel[];
	enums: PrismaEnum[];
	migrations: string[];
	migrationMetadata: string[];
}

interface PrismaBlock {
	kind: "enum" | "model";
	name: string;
	lines: string[];
}

function parseBlocks(schema: string): PrismaBlock[] {
	const blocks: PrismaBlock[] = [];
	let activeBlock: PrismaBlock | undefined;

	for (const rawLine of schema.split(/\r?\n/)) {
		const line = rawLine.trim();
		const start = line.match(/^(enum|model)\s+([A-Za-z_]\w*)\s*\{$/);

		if (start) {
			const kind = start[1];
			const name = start[2];
			if ((kind === "enum" || kind === "model") && name) {
				activeBlock = { kind, name, lines: [] };
			}
			continue;
		}

		if (!activeBlock) {
			continue;
		}

		if (line === "}") {
			blocks.push(activeBlock);
			activeBlock = undefined;
			continue;
		}

		activeBlock.lines.push(line);
	}

	return blocks;
}

export function parsePrismaSchema(schema: string): {
	models: PrismaModel[];
	enums: PrismaEnum[];
} {
	const models: PrismaModel[] = [];
	const enums: PrismaEnum[] = [];

	for (const block of parseBlocks(schema)) {
		if (block.kind === "enum") {
			const values = block.lines
				.filter((line) => line.length > 0 && !line.startsWith("//"))
				.map((line) => line.split(/\s+/)[0])
				.filter((value): value is string => Boolean(value));
			enums.push({ name: block.name, values });
			continue;
		}

		const attributes = block.lines.filter((line) => line.startsWith("@@"));
		const fields = block.lines.flatMap((line) => {
			if (line.length === 0 || line.startsWith("//") || line.startsWith("@@")) {
				return [];
			}

			const [name, type, ...attributes] = line.split(/\s+/);
			if (!name || !type) {
				return [];
			}

			return [
				{
					name,
					type,
					attributes: attributes.join(" "),
				},
			];
		});

		models.push({ name: block.name, fields, attributes });
	}

	return {
		models: models.sort((left, right) => left.name.localeCompare(right.name)),
		enums: enums.sort((left, right) => left.name.localeCompare(right.name)),
	};
}

export async function listMigrations(projectRoot: string): Promise<string[]> {
	return (
		await listKnownFiles(projectRoot, MIGRATIONS_PATH, new Set([".sql"]))
	).filter((path) => path.endsWith("/migration.sql"));
}

export async function listMigrationMetadata(
	projectRoot: string,
): Promise<string[]> {
	const metadata: string[] = [];

	for (const path of MIGRATION_METADATA_PATHS) {
		try {
			await readKnownFile(projectRoot, path, MIGRATION_METADATA_PATHS);
			metadata.push(path);
		} catch {
			// Ignore optional metadata files that are not present.
		}
	}

	return metadata;
}

export async function readDatabaseSchema(projectRoot: string): Promise<string> {
	return readKnownFile(projectRoot, SCHEMA_PATH, [SCHEMA_PATH]);
}

export async function readMigration(
	projectRoot: string,
	path: string,
): Promise<string> {
	const migrations = await listMigrations(projectRoot);
	return readKnownFile(projectRoot, path, migrations);
}

export async function readMigrationMetadata(
	projectRoot: string,
	path: string,
): Promise<string> {
	return readKnownFile(
		projectRoot,
		path,
		await listMigrationMetadata(projectRoot),
	);
}

export async function getDatabaseSummary(
	projectRoot: string,
): Promise<DatabaseSummary> {
	const schema = await readDatabaseSchema(projectRoot);
	const parsedSchema = parsePrismaSchema(schema);

	return {
		orm: "Prisma",
		schemaFiles: [SCHEMA_PATH],
		models: parsedSchema.models,
		enums: parsedSchema.enums,
		migrations: await listMigrations(projectRoot),
		migrationMetadata: await listMigrationMetadata(projectRoot),
	};
}

export function getDatabaseWorkflow(workflow: DatabaseWorkflow): {
	workflow: DatabaseWorkflow;
	steps: string[];
	notes: string[];
} {
	const workflows: Record<
		DatabaseWorkflow,
		{ steps: string[]; notes: string[] }
	> = {
		"change-schema": {
			steps: [
				"Edit prisma/schema.prisma.",
				"Run npm run db:migrate:dev -- --name <descriptive_name>.",
				"Review the generated migration.sql before committing it.",
				"Run npm run typecheck and the relevant tests.",
			],
			notes: [
				"Use db:migrate:dev for local schema changes; db:generate only refreshes the Prisma client.",
				"Preserve organizationId filters and indexes on tenant-owned data.",
			],
		},
		"apply-production": {
			steps: [
				"Deploy code that already contains reviewed migration files.",
				"Run npm run db:migrate in the deployment environment.",
				"Verify application health before removing compatibility code.",
			],
			notes: [
				"db:migrate runs prisma migrate deploy and does not generate migrations.",
				"Back up production data before destructive or irreversible changes.",
			],
		},
		"inspect-data": {
			steps: [
				"Run npm run db:studio.",
				"Inspect data without changing schema.",
			],
			notes: [
				"Prisma Studio uses DATABASE_URL from the active environment.",
				"Do not point local tooling at production unintentionally.",
			],
		},
		prototype: {
			steps: [
				"Edit prisma/schema.prisma.",
				"Use npm run db:push only for disposable local prototyping.",
				"Create a real migration with db:migrate:dev before sharing the change.",
			],
			notes: [
				"db:push does not create migration history and is not the release workflow.",
			],
		},
	};

	return { workflow, ...workflows[workflow] };
}
