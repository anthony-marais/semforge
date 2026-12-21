import { execFileSync } from "node:child_process";

import { expect, test } from "@playwright/test";

test.beforeEach(() =>
	execFileSync(process.execPath, ["tests/e2e/seed.mjs"], { env: process.env }),
);

test("browser Back closes a modal without leaving the page", async ({
	page,
}) => {
	// The full production-mode suite signs in repeatedly from localhost.
	// Give this independent browser a distinct client IP for auth rate limits.
	await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.42" });
	await page.goto("/auth/sign-in");
	await page.getByLabel("Email").fill("owner@e2e.local");
	await page.getByLabel("Password", { exact: true }).fill("E2e-password-123!");
	const signInResponse = page.waitForResponse((response) =>
		response.url().includes("/api/auth/sign-in/email"),
	);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	expect((await signInResponse).status()).toBe(200);
	await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });

	const trigger = page.getByRole("button", {
		name: "Create an Organization",
	});
	await trigger.click();
	const dialog = page.getByRole("dialog", { name: "Create Organization" });
	await expect(dialog).toBeVisible();
	await expect
		.poll(() =>
			page.evaluate(
				() => typeof window.history.state?.niceModalHistoryToken === "string",
			),
		)
		.toBe(true);
	await dialog.getByRole("button", { name: "Close" }).click();
	await expect(dialog).toBeHidden();
	await expect(trigger).toBeFocused();
	await expect
		.poll(() =>
			page.evaluate(() => window.history.state?.niceModalHistoryToken ?? null),
		)
		.toBeNull();

	await trigger.click();
	await expect(dialog).toBeVisible();
	await expect
		.poll(() =>
			page.evaluate(
				() => typeof window.history.state?.niceModalHistoryToken === "string",
			),
		)
		.toBe(true);

	await page.goBack();

	await expect(dialog).toBeHidden();
	await expect(trigger).toBeFocused();
	await expect(page).toHaveURL(/\/dashboard$/);
	await expect
		.poll(() =>
			page.evaluate(() => window.history.state?.niceModalHistoryToken ?? null),
		)
		.toBeNull();
});
