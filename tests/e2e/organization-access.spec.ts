import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import pg from "pg";

function localQaPool() {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl)
		throw new Error("A disposable local QA database is required");
	const url = new URL(databaseUrl);
	if (
		!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
		!/(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(url.pathname.slice(1))
	) {
		throw new Error(
			"Organization access fixtures may only modify a local test/qa database",
		);
	}
	return new pg.Pool({ connectionString: databaseUrl });
}

test("organization lookups reject real non-members with 404 instead of 500", async ({
	baseURL,
	context,
}) => {
	const pool = localQaPool();
	const organizationId = randomUUID();
	try {
		execFileSync(process.execPath, ["tests/e2e/seed.mjs"], {
			env: process.env,
		});
		await pool.query(
			"INSERT INTO organization (id, name, slug) VALUES ($1, $2, $3)",
			[
				organizationId,
				"Private QA organization",
				`private-qa-${organizationId}`,
			],
		);
		const signIn = await context.request.post("/api/auth/sign-in/email", {
			data: { email: "owner@e2e.local", password: "E2e-password-123!" },
			headers: { Origin: baseURL!, "X-Forwarded-For": "198.51.100.210" },
		});
		expect(signIn.status()).toBe(200);

		for (const id of [organizationId, randomUUID()]) {
			const response = await context.request.get("/api/trpc/organization.get", {
				params: { input: JSON.stringify({ json: { id } }) },
			});
			expect(response.status()).toBe(404);
			const body = await response.json();
			expect(body.error.json).toMatchObject({
				message: "Organization not found",
				data: { code: "NOT_FOUND" },
			});
			expect(body.result).toBeUndefined();
			expect(JSON.stringify(body)).not.toContain("Private QA organization");
		}
	} finally {
		await pool.query("DELETE FROM organization WHERE id = $1", [
			organizationId,
		]);
		await pool.end();
	}
});

test("a removed member is redirected from organization pages without a server error", async ({
	baseURL,
	context,
	page,
}) => {
	const pool = localQaPool();
	let membership: { userId: string; organizationId: string } | null = null;
	try {
		execFileSync(process.execPath, ["tests/e2e/seed.mjs"], {
			env: process.env,
		});
		const signIn = await context.request.post("/api/auth/sign-in/email", {
			data: { email: "owner@e2e.local", password: "E2e-password-123!" },
			headers: { Origin: baseURL!, "X-Forwarded-For": "198.51.100.211" },
		});
		expect(signIn.status()).toBe(200);
		const { user } = await signIn.json();
		const organization = await pool.query<{ id: string }>(
			"SELECT id FROM organization WHERE slug = $1",
			["e2e-organization"],
		);
		const organizationId = organization.rows[0]!.id;
		const active = await context.request.post(
			"/api/auth/organization/set-active",
			{
				data: { organizationId },
				headers: { Origin: baseURL! },
			},
		);
		expect(active.status()).toBe(200);
		membership = { userId: user.id, organizationId };
		await pool.query(
			"DELETE FROM member WHERE user_id = $1 AND organization_id = $2",
			[user.id, organizationId],
		);

		const pageErrors: string[] = [];
		page.on("pageerror", (error) => pageErrors.push(error.message));
		const response = await page.goto("/dashboard/organization");
		expect(response?.status()).toBeLessThan(500);
		await expect(page).toHaveURL(/\/dashboard(?:\?|$)/);
		expect(pageErrors).toEqual([]);
	} finally {
		if (membership) {
			await pool.query(
				`INSERT INTO member (organization_id, user_id, role) VALUES ($1, $2, 'owner')
				 ON CONFLICT (user_id, organization_id) DO UPDATE SET role = 'owner'`,
				[membership.organizationId, membership.userId],
			);
		}
		await pool.end();
	}
});
