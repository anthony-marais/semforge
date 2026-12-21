import { execFileSync } from "node:child_process";

import { expect, test } from "@playwright/test";

test("a stale browser document cannot sign out or load the new account", async ({
	baseURL,
	context,
	page,
}) => {
	execFileSync(process.execPath, ["tests/e2e/seed.mjs"], { env: process.env });

	async function signIn(email: string, ip: string) {
		const response = await context.request.post("/api/auth/sign-in/email", {
			data: { email, password: "E2e-password-123!" },
			headers: { Origin: baseURL!, "X-Forwarded-For": ip },
		});
		expect(response.ok()).toBe(true);
		const result = (await response.json()) as { user: { id: string } };
		return result.user.id;
	}

	const original = await signIn("owner@e2e.local", "198.51.100.80");
	const html = await page.goto("/dashboard");
	expect(html?.headers()["cache-control"]).toContain("no-store");
	await expect(page.locator("html")).toHaveAttribute(
		"data-auth-account",
		original,
	);

	// A second tab shares cookies but does not share the first document's identity.
	const current = await signIn("member@e2e.local", "198.51.100.81");
	expect(current).not.toBe(original);

	const account = page.getByRole("button", { name: /E2E Owner/ });
	await account.click();
	const logout = page.waitForResponse((response) =>
		response.url().endsWith("/api/auth/sign-out"),
	);
	await page.getByRole("menuitem", { name: "Sign out" }).click();
	const rejected = await logout;
	expect(rejected.status()).toBe(409);
	expect(rejected.request().headers()["x-auth-user-id"]).toBe(original);
	await expect(
		page.getByText(/Your account changed in another tab/),
	).toBeVisible();

	const staleQuery = await context.request.get("/api/trpc/user.getSession", {
		headers: { "x-auth-user-id": original },
	});
	expect(staleQuery.status()).toBe(409);
	expect(await staleQuery.text()).toContain(
		"Your account changed in another tab",
	);

	const privateRoute = page.waitForResponse((response) =>
		new URL(response.url()).pathname.startsWith("/_serverFn/"),
	);
	await account.click();
	await page.getByRole("menuitem", { name: /^Profile/ }).click();
	const loader = await privateRoute;
	expect(loader.request().headers()["x-auth-user-id"]).toBe(original);
	expect(await loader.text()).toContain("Your account changed in another tab");

	const freshPage = await context.newPage();
	const publicDocument = await freshPage.goto("/");
	expect(publicDocument?.headers()["cache-control"]).toContain("no-store");
	await expect(freshPage.locator("html")).toHaveAttribute(
		"data-auth-account",
		current,
	);
	const session = await context.request.get("/api/auth/get-session");
	expect(await session.json()).toMatchObject({ user: { id: current } });
});
