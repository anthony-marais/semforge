/** Normalize only public deployment metadata across Vercel framework presets. */
export function getVercelPublicEnv(source: Record<string, unknown>) {
	function read(key: string): string | undefined {
		for (const name of [`NEXT_PUBLIC_${key}`, `VITE_${key}`, key]) {
			const value = source[name];
			if (typeof value === "string" && value.length > 0) return value;
		}
		return undefined;
	}

	return {
		NEXT_PUBLIC_VERCEL_ENV: read("VERCEL_ENV"),
		NEXT_PUBLIC_VERCEL_URL: read("VERCEL_URL"),
		NEXT_PUBLIC_VERCEL_BRANCH_URL: read("VERCEL_BRANCH_URL"),
		NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF: read("VERCEL_GIT_COMMIT_REF"),
		NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: read(
			"VERCEL_PROJECT_PRODUCTION_URL",
		),
	};
}
