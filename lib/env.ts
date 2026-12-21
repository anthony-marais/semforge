import { createEnv } from "@t3-oss/env-core";
import { z } from "zod/v4";

import { getVercelPublicEnv } from "@/lib/vercel-env";

export const env = createEnv({
	clientPrefix: "NEXT_PUBLIC_",
	/**
	 * Server-side environment variables schema.
	 * These are only available on the server.
	 */
	server: {
		// Node
		NODE_ENV: z
			.enum(["development", "test", "production"])
			.default("development"),

		// Auth
		BETTER_AUTH_SECRET: z.string().min(1),
		GOOGLE_CLIENT_ID: z.string().optional(),
		GOOGLE_CLIENT_SECRET: z.string().optional(),

		// Database
		POSTGRES_USER: z.string().default("postgres"),
		POSTGRES_PASSWORD: z.string().default("password"),
		POSTGRES_DB: z.string().default("database"),
		POSTGRES_HOST: z.string().default("localhost"),
		POSTGRES_PORT: z.string().default("5432"),
		DATABASE_URL: z.string().url(),

		// Email
		EMAIL_FROM: z.string().optional(),
		RESEND_API_KEY: z.string().optional(),

		// Monitoring / Sentry
		SENTRY_ORG: z.string().optional(),
		SENTRY_PROJECT: z.string().optional(),
		SENTRY_AUTH_TOKEN: z.string().optional(),

		// Storage / S3
		S3_ACCESS_KEY_ID: z.string().optional(),
		S3_SECRET_ACCESS_KEY: z.string().optional(),
		S3_ENDPOINT: z.string().optional(),
		S3_REGION: z.string().optional(),

		// Stripe / Billing
		STRIPE_SECRET_KEY: z.string().optional(),
		STRIPE_WEBHOOK_SECRET: z.string().optional(),
		STRIPE_CHECKOUT_MODE: z.enum(["embedded", "hosted"]).default("hosted"),

		// Cloudflare Turnstile (Captcha)
		TURNSTILE_SECRET_KEY: z.string().optional(),

		// Build / CI
		ANALYZE: z
			.string()
			.default("false")
			.transform((val) => val === "true"),
		CI: z.string().optional(),
		VERCEL: z.string().optional(),
		VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
	},

	/**
	 * Client-side environment variables schema.
	 * These must be prefixed with `NEXT_PUBLIC_` to be exposed to the client.
	 */
	client: {
		NEXT_PUBLIC_NODE_ENV: z
			.enum(["development", "test", "production"])
			.default("development"),
		NEXT_PUBLIC_LOG_LEVEL: z
			.enum(["trace", "debug", "info", "warn", "error", "fatal"])
			.default("info"),
		NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
		NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
		NEXT_PUBLIC_IMAGES_BUCKET_NAME: z.string().optional(),

		// Stripe / Billing (public)
		NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),

		// Cloudflare Turnstile (Captcha)
		NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
		// Stripe Price IDs for each plan
		NEXT_PUBLIC_STRIPE_PRICE_PRO_MONTHLY: z.string().optional(),
		NEXT_PUBLIC_STRIPE_PRICE_PRO_YEARLY: z.string().optional(),
		NEXT_PUBLIC_STRIPE_PRICE_LIFETIME: z.string().optional(),

		// Stripe Price IDs for credit packages
		NEXT_PUBLIC_STRIPE_PRICE_CREDITS_STARTER: z.string().optional(),
		NEXT_PUBLIC_STRIPE_PRICE_CREDITS_BASIC: z.string().optional(),
		NEXT_PUBLIC_STRIPE_PRICE_CREDITS_PRO: z.string().optional(),

		// Vercel-provided
		NEXT_PUBLIC_VERCEL_ENV: z
			.enum(["development", "preview", "production"])
			.optional(),
		NEXT_PUBLIC_VERCEL_URL: z.string().optional(),
		NEXT_PUBLIC_VERCEL_BRANCH_URL: z.string().optional(),
		NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF: z.string().optional(),
		NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
	},

	// Vite exposes VITE_ and NEXT_PUBLIC_ values (see vite.config.ts).
	// Server secrets are read from process.env only in the server build.
	isServer: import.meta.env.SSR,
	runtimeEnv: import.meta.env.SSR
		? {
				...process.env,
				...getVercelPublicEnv(process.env),
				NEXT_PUBLIC_NODE_ENV: process.env.NODE_ENV,
			}
		: {
				...import.meta.env,
				...getVercelPublicEnv(import.meta.env),
				NEXT_PUBLIC_NODE_ENV: import.meta.env.MODE,
			},

	/**
	 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation.
	 * This is useful for Docker builds.
	 */
	skipValidation:
		import.meta.env.SSR && process.env.SKIP_ENV_VALIDATION === "true",

	/**
	 * Makes it so that empty strings are treated as undefined.
	 * `SOME_VAR: z.string()` and `SOME_VAR=''` will throw an error.
	 */
	emptyStringAsUndefined: true,
});
