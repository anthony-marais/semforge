import { fileURLToPath } from "node:url";

import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";

dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)) });

const isCI = !!process.env.CI;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const emailPort = Number(new URL(baseURL).port || 80) + 10_000;
const emailBaseURL = `http://127.0.0.1:${emailPort}`;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
	testDir: "./tests/e2e",
	fullyParallel: false,
	forbidOnly: isCI,
	retries: isCI ? 1 : 0,
	workers: 1,
	reporter: [["html"]],
	use: {
		baseURL,
		trace: "on-first-retry",
		video: {
			mode: "retain-on-failure",
			size: { width: 640, height: 480 },
		},
	},
	projects: [
		{ name: "setup", testMatch: /.*\.setup\.ts/ },
		{
			name: "chromium",
			use: {
				...devices["Desktop Chrome"],
			},
		},
	],
	webServer: [
		{
			command: "node tests/e2e/mock-resend.mjs",
			url: `${emailBaseURL}/__health`,
			env: { PLAYWRIGHT_EMAIL_PORT: String(emailPort) },
			reuseExistingServer: false,
			stdout: "pipe",
		},
		{
			command: "npm run build -- --logLevel error && npm run start",
			url: baseURL,
			env: {
				// Always build the local server that `npm run start` executes, even
				// when QA loads credentials from a Vercel preview environment.
				NITRO_PRESET: "node-server",
				VERCEL: "",
				RESEND_BASE_URL: emailBaseURL,
				RESEND_API_KEY: "re_test_local",
				EMAIL_FROM: "Acme <notifications@example.test>",
			},
			// Reusing a dev server could send E2E mail to its real email provider.
			reuseExistingServer: false,
			stdout: "pipe",
			timeout: 180 * 1000,
		},
	],
});
