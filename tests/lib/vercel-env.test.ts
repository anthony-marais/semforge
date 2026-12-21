import { describe, expect, it } from "vitest";

import { getVercelPublicEnv } from "@/lib/vercel-env";

describe("public Vercel deployment metadata", () => {
	it("recognizes native runtime variables", () => {
		expect(
			getVercelPublicEnv({
				VERCEL_ENV: "production",
				VERCEL_URL: "deployment.vercel.app",
				VERCEL_BRANCH_URL: "branch.vercel.app",
				VERCEL_GIT_COMMIT_REF: "main",
				VERCEL_PROJECT_PRODUCTION_URL: "app.example.com",
			}),
		).toEqual({
			NEXT_PUBLIC_VERCEL_ENV: "production",
			NEXT_PUBLIC_VERCEL_URL: "deployment.vercel.app",
			NEXT_PUBLIC_VERCEL_BRANCH_URL: "branch.vercel.app",
			NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF: "main",
			NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "app.example.com",
		});
	});

	it("recognizes Vite-prefixed build metadata", () => {
		expect(
			getVercelPublicEnv({
				VITE_VERCEL_ENV: "preview",
				VITE_VERCEL_URL: "preview.vercel.app",
			}),
		).toMatchObject({
			NEXT_PUBLIC_VERCEL_ENV: "preview",
			NEXT_PUBLIC_VERCEL_URL: "preview.vercel.app",
		});
	});

	it("preserves explicit public overrides ahead of Vite and native values", () => {
		expect(
			getVercelPublicEnv({
				NEXT_PUBLIC_VERCEL_URL: "explicit.vercel.app",
				VITE_VERCEL_URL: "vite.vercel.app",
				VERCEL_URL: "native.vercel.app",
			}).NEXT_PUBLIC_VERCEL_URL,
		).toBe("explicit.vercel.app");
	});

	it("prefers Vite metadata over native metadata", () => {
		expect(
			getVercelPublicEnv({
				VITE_VERCEL_URL: "vite.vercel.app",
				VERCEL_URL: "native.vercel.app",
			}).NEXT_PUBLIC_VERCEL_URL,
		).toBe("vite.vercel.app");
	});

	it("treats empty values as unset", () => {
		expect(
			getVercelPublicEnv({
				NEXT_PUBLIC_VERCEL_URL: "",
				VITE_VERCEL_URL: "",
				VERCEL_URL: "native.vercel.app",
			}).NEXT_PUBLIC_VERCEL_URL,
		).toBe("native.vercel.app");
	});

	it("does not forward secrets or unrelated public variables", () => {
		const result = getVercelPublicEnv({
			DATABASE_URL: "private-database",
			BETTER_AUTH_SECRET: "private-auth-secret",
			VERCEL_OIDC_TOKEN: "private-oidc-token",
			VITE_UNRELATED: "unrelated",
			VERCEL_URL: "public.vercel.app",
		});
		expect(Object.values(result).filter(Boolean)).toEqual([
			"public.vercel.app",
		]);
		expect(Object.keys(result)).toHaveLength(5);
	});

	it("ignores non-string metadata", () => {
		expect(
			getVercelPublicEnv({ VITE_VERCEL_URL: false, VERCEL_URL: 123 })
				.NEXT_PUBLIC_VERCEL_URL,
		).toBeUndefined();
	});
});
