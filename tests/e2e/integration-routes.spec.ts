import { expect, test } from "@playwright/test";

test("integration routes reject unsigned and unauthenticated requests", async ({
	request,
}) => {
	const chat = await request.post("/api/ai/chat", {
		data: { messages: [] },
	});
	expect(chat.status()).toBe(401);

	const webhook = await request.post("/api/webhooks/stripe", {
		data: {},
	});
	expect(webhook.status()).toBe(400);

	const organization = await request.get("/api/trpc/organization.list");
	expect(organization.status()).toBe(401);

	const incompleteStoragePath = await request.get("/storage/images");
	expect(incompleteStoragePath.status()).toBe(400);
	const unknownBucket = await request.get("/storage/unknown/file.png");
	expect(unknownBucket.status()).toBe(404);
});

test("API CORS permits only configured origins", async ({
	baseURL,
	request,
}) => {
	const origin = new URL(baseURL!).origin;
	const allowed = await request.fetch("/api/auth/get-session", {
		method: "OPTIONS",
		headers: {
			Origin: origin,
			"Access-Control-Request-Method": "GET",
		},
	});
	expect(allowed.status()).toBe(204);
	expect(allowed.headers()["access-control-allow-origin"]).toBe(origin);

	const denied = await request.fetch("/api/auth/get-session", {
		method: "OPTIONS",
		headers: {
			Origin: "https://untrusted.example",
			"Access-Control-Request-Method": "GET",
		},
	});
	expect(denied.status()).toBe(403);
	expect(denied.headers()["access-control-allow-origin"]).toBeUndefined();
});
