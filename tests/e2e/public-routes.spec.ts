import { expect, test } from "@playwright/test";

const publicPages = [
	"/",
	"/fr",
	"/about",
	"/fr/about",
	"/pricing",
	"/fr/pricing",
	"/contact",
	"/saas",
	"/security",
	"/concepts",
	"/design-partners",
	"/legal/privacy",
	"/legal/terms",
	"/legal/cookies",
	"/fr/legal/privacy",
	"/fr/legal/terms",
	"/fr/legal/cookies",
];

test("marketing and legal pages render without client errors", async ({
	page,
}) => {
	const pageErrors: string[] = [];
	page.on("pageerror", (error) => pageErrors.push(error.message));

	for (const path of publicPages) {
		const response = await page.goto(path);
		expect(response?.status(), path).toBe(200);
		await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
	}

	expect(pageErrors).toEqual([]);
});

test("retired starter routes redirect to Semforge pages", async ({ page }) => {
	await page.goto("/blog");
	await expect(page).toHaveURL(/\/concepts$/);
	await page.goto("/docs");
	await expect(page).toHaveURL(/\/concepts$/);
	await page.goto("/careers");
	await expect(page).toHaveURL(/\/about$/);
});

test("generated public assets have the expected content types", async ({
	request,
}) => {
	const image = await request.get("/og-image");
	expect(image.status()).toBe(200);
	expect(image.headers()["content-type"]).toContain("image/png");
	expect((await image.body()).length).toBeGreaterThan(100);

	const robots = await request.get("/robots.txt");
	expect(robots.status()).toBe(200);
	expect(await robots.text()).toContain("Disallow: /dashboard/");

	const sitemap = await request.get("/sitemap.xml");
	expect(sitemap.status()).toBe(200);
	expect(sitemap.headers()["content-type"]).toContain("application/xml");
	expect(await sitemap.text()).toContain("/pricing");
	expect(await sitemap.text()).toContain("/fr/pricing");
	expect(await sitemap.text()).toContain("/fr/legal/privacy");
});
