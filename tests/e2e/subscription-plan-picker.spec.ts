import { execFileSync } from "node:child_process";

import { expect, test } from "@playwright/test";

test("an organization owner can compare subscription billing intervals", async ({
	page,
}) => {
	test.skip(
		!process.env.STRIPE_SECRET_KEY ||
			!process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_MONTHLY ||
			!process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_YEARLY ||
			!process.env.NEXT_PUBLIC_STRIPE_PRICE_LIFETIME,
		"Requires Stripe test configuration for the plan picker",
	);

	execFileSync(process.execPath, ["tests/e2e/seed.mjs"], { env: process.env });
	await page.setExtraHTTPHeaders({
		"x-forwarded-for": "198.51.100.150",
	});
	await page.goto("/auth/sign-in");
	await page.getByLabel("Email").fill("owner@e2e.local");
	await page.getByLabel("Password", { exact: true }).fill("E2e-password-123!");
	const signInResponse = page.waitForResponse((response) =>
		response.url().includes("/api/auth/sign-in/email"),
	);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	expect((await signInResponse).status()).toBe(200);
	await expect(page).toHaveURL(/\/dashboard/);
	await page.getByRole("button", { name: "Open E2E Organization" }).click();
	await expect(page).toHaveURL(/\/dashboard\/organization/);
	await page.goto("/dashboard/organization/settings?tab=subscription");

	await expect(page.getByText("Offre actuelle", { exact: true })).toBeVisible();
	await expect(
		page.getByRole("heading", { name: "Upgrade your plan" }),
	).toBeVisible();
	const monthly = page.getByRole("button", { name: "Billed monthly" });
	const yearly = page.getByRole("button", { name: /Billed yearly/ });
	await expect(monthly).toHaveAttribute("aria-pressed", "true");
	await expect(yearly).toHaveAttribute("aria-pressed", "false");

	const proCard = page.locator('[data-slot="card"]').filter({
		has: page.locator('[data-slot="card-title"]').filter({ hasText: /^Pro$/ }),
	});
	const lifetimeCard = page.locator('[data-slot="card"]').filter({
		has: page
			.locator('[data-slot="card-title"]')
			.filter({ hasText: /^Lifetime$/ }),
	});
	await expect(proCard.getByText("$29.00")).toBeVisible();
	await expect(lifetimeCard.getByText("$499.00")).toBeVisible();

	await yearly.click();
	await expect(monthly).toHaveAttribute("aria-pressed", "false");
	await expect(yearly).toHaveAttribute("aria-pressed", "true");
	await expect(proCard.getByText("$23.17")).toBeVisible();
	await expect(proCard.getByText("$278.00 billed yearly")).toBeVisible();
	await expect(lifetimeCard.getByText("$499.00")).toBeVisible();
});
