import { execFileSync } from "node:child_process";

import { expect, test } from "@playwright/test";
import pg from "pg";

const { Pool } = pg;

test.beforeEach(() => {
	const databaseUrl = process.env.DATABASE_URL;
	const databaseName = databaseUrl
		? new URL(databaseUrl).pathname.slice(1)
		: "";
	test.skip(
		!/(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(databaseName),
		"Email authentication tests require a disposable test database",
	);
});

type CapturedEmail = {
	to: string;
	subject: string;
	html: string;
};

function getEmailBaseURL(baseURL: string): string {
	const port = Number(new URL(baseURL).port || 80) + 10_000;
	return `http://127.0.0.1:${port}`;
}

function getActionLink(email: CapturedEmail, path: string): string {
	const links = [...email.html.matchAll(/href="([^"]+)"/g)].map((match) =>
		match[1]!.replaceAll("&amp;", "&"),
	);
	const link = links.find((candidate) =>
		new URL(candidate).pathname.includes(path),
	);
	expect(link, `${email.subject} should contain a ${path} link`).toBeTruthy();
	return link!;
}

test("signup, email verification, and password reset work end to end", async ({
	baseURL,
	browser,
	page,
	request,
}) => {
	test.setTimeout(90_000);
	const emailBaseURL = getEmailBaseURL(baseURL!);
	const email = `new-user-${Date.now()}@e2e.local`;
	const password = "E2e-password-123!";
	const newPassword = "E2e-new-password-456!";
	await request.delete(`${emailBaseURL}/__messages`);

	await page.goto("/auth/sign-up");
	await page.getByLabel("Name").fill("New E2E User");
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password", { exact: true }).fill(password);
	await page.getByRole("button", { name: "Create account" }).click();
	await expect(page).toHaveURL(/\/auth\/verify-email\?/, { timeout: 30_000 });

	let verificationEmail: CapturedEmail | undefined;
	await expect
		.poll(async () => {
			const response = await request.get(`${emailBaseURL}/__messages`);
			const messages = (await response.json()) as CapturedEmail[];
			verificationEmail = messages.find(
				(message) =>
					message.to === email && message.subject === "Verify email address",
			);
			return verificationEmail;
		})
		.toBeTruthy();
	await page.goto(getActionLink(verificationEmail!, "/verify-email"));
	await expect(
		page.getByRole("heading", { name: "Email verified" }),
	).toBeVisible();
	const originalSession = await page.request.get("/api/auth/get-session");
	expect(originalSession.ok()).toBe(true);
	expect(await originalSession.json()).toMatchObject({ user: { email } });

	const freshContext = await browser.newContext();
	try {
		const freshPage = await freshContext.newPage();
		await freshPage.goto("/auth/forgot-password");
		await freshPage.getByLabel("Email").fill(email);
		await freshPage.getByRole("button", { name: "Send instructions" }).click();
		await expect(freshPage.getByText("Link sent")).toBeVisible();

		let resetEmail: CapturedEmail | undefined;
		await expect
			.poll(async () => {
				const response = await request.get(`${emailBaseURL}/__messages`);
				const messages = (await response.json()) as CapturedEmail[];
				resetEmail = messages.find(
					(message) =>
						message.to === email &&
						message.subject === "Reset password instructions",
				);
				return resetEmail;
			})
			.toBeTruthy();
		await freshPage.goto(getActionLink(resetEmail!, "/reset-password"));
		await freshPage.getByLabel("New password").fill(newPassword);
		await freshPage.getByRole("button", { name: "Reset password" }).click();
		await expect(
			freshPage.getByText("Your password has been reset successfully."),
		).toBeVisible();
		const revokedSession = await page.request.get("/api/auth/get-session");
		expect(revokedSession.ok()).toBe(true);
		expect(await revokedSession.json()).toBeNull();

		await freshPage.goto("/auth/sign-in");
		await freshPage.getByLabel("Email").fill(email);
		await freshPage.getByLabel("Password", { exact: true }).fill(newPassword);
		await freshPage
			.getByRole("button", { name: "Sign in", exact: true })
			.click();
		await expect(freshPage).toHaveURL(/\/dashboard/, { timeout: 30_000 });
	} finally {
		await freshContext.close();
	}
});

test("an invited user can verify their email and join an organization", async ({
	baseURL,
	browser,
	page,
	request,
}) => {
	test.setTimeout(90_000);
	execFileSync(process.execPath, ["tests/e2e/seed.mjs"], { env: process.env });
	const emailBaseURL = getEmailBaseURL(baseURL!);
	const email = `invited-${Date.now()}@e2e.local`;
	const organizationName = `Invitation E2E ${Date.now()}`;
	await request.delete(`${emailBaseURL}/__messages`);
	await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.180" });

	await page.goto("/auth/sign-in");
	await page.getByLabel("Email").fill("owner@e2e.local");
	await page.getByLabel("Password", { exact: true }).fill("E2e-password-123!");
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
	await page.getByRole("button", { name: "Create an Organization" }).click();
	const createDialog = page.getByRole("dialog", {
		name: "Create Organization",
	});
	await createDialog.getByLabel("Organization Name").fill(organizationName);
	await createDialog
		.getByRole("button", { name: "Create Organization" })
		.click();
	await expect(page).toHaveURL(/\/dashboard\/organization/, {
		timeout: 30_000,
	});
	await page.goto("/dashboard/organization/settings?tab=members");
	await page.getByLabel("Email address").fill(email);
	await page.getByRole("button", { name: "Send Invite" }).click();
	await expect(page.getByText("Invitation sent successfully.")).toBeVisible();

	let invitationEmail: CapturedEmail | undefined;
	await expect
		.poll(async () => {
			const response = await request.get(`${emailBaseURL}/__messages`);
			const messages = (await response.json()) as CapturedEmail[];
			invitationEmail = messages.find(
				(message) =>
					message.to === email && message.subject === "Organization invitation",
			);
			return invitationEmail;
		})
		.toBeTruthy();

	const inviteLink = getActionLink(invitationEmail!, "/auth/sign-up");
	const invitationId = new URL(inviteLink).searchParams.get("invitationId");
	expect(invitationId).toBeTruthy();
	const invitedContext = await browser.newContext({
		extraHTTPHeaders: { "x-forwarded-for": "198.51.100.181" },
	});
	try {
		const invitedPage = await invitedContext.newPage();
		await invitedPage.goto(inviteLink);
		await expect(invitedPage.getByLabel("Email")).toHaveValue(email);
		await invitedPage.getByLabel("Name").fill("Invited E2E User");
		await invitedPage
			.getByLabel("Password", { exact: true })
			.fill("E2e-password-123!");
		await invitedPage.getByRole("button", { name: "Create account" }).click();
		await expect(invitedPage).toHaveURL(/\/auth\/verify-email\?/, {
			timeout: 30_000,
		});

		let verificationEmail: CapturedEmail | undefined;
		await expect
			.poll(async () => {
				const response = await request.get(`${emailBaseURL}/__messages`);
				const messages = (await response.json()) as CapturedEmail[];
				verificationEmail = messages.find(
					(message) =>
						message.to === email && message.subject === "Verify email address",
				);
				return verificationEmail;
			})
			.toBeTruthy();
		await invitedPage.goto(getActionLink(verificationEmail!, "/verify-email"));
		await expect(
			invitedPage.getByRole("heading", { name: "Email verified" }),
		).toBeVisible();
		await invitedPage.getByRole("link", { name: "Continue" }).click();
		await expect(invitedPage).toHaveURL(
			new RegExp(`/dashboard/organization-invitation/${invitationId}`),
			{ timeout: 30_000 },
		);
		await invitedPage.getByRole("button", { name: "Accept" }).click();

		const pool = new Pool({ connectionString: process.env.DATABASE_URL });
		try {
			await expect
				.poll(async () => {
					const membership = await pool.query<{ role: string }>(
						`SELECT m.role FROM member m
						 JOIN "user" u ON u.id = m.user_id
						 JOIN organization o ON o.id = m.organization_id
						 WHERE u.email = $1 AND o.name = $2`,
						[email, organizationName],
					);
					return membership.rows[0]?.role;
				})
				.toBe("member");
		} finally {
			await pool.end();
		}
	} finally {
		await invitedContext.close();
	}
});
