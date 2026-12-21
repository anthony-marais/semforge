import { expect, test } from "@playwright/test";

test("Google sign-in begins with the configured OAuth client and callback", async ({
	baseURL,
	request,
}) => {
	test.skip(
		!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET,
		"Google OAuth credentials are not configured",
	);

	const response = await request.post("/api/auth/sign-in/social", {
		data: { provider: "google", callbackURL: "/dashboard" },
		headers: { Origin: baseURL! },
		maxRedirects: 0,
	});
	expect(response.status(), await response.text()).toBe(200);
	const result = (await response.json()) as { url?: string };
	expect(result.url).toBeTruthy();
	const authorizationUrl = new URL(result.url!);
	expect(authorizationUrl.hostname).toBe("accounts.google.com");
	expect(authorizationUrl.searchParams.get("client_id")).toBe(
		process.env.GOOGLE_CLIENT_ID,
	);
	expect(authorizationUrl.searchParams.get("redirect_uri")).toBe(
		`${baseURL}/api/auth/callback/google`,
	);
	expect(authorizationUrl.searchParams.get("state")).toBeTruthy();
});
