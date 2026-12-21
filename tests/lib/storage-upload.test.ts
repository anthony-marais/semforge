import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	session: vi.fn(),
	organization: vi.fn(),
	upload: vi.fn(),
}));
vi.mock("@/config/auth.config", () => ({
	authConfig: { trustedOrigins: ["https://app.example.test"] },
}));
vi.mock("@/config/storage.config", () => ({
	storageConfig: { bucketNames: { images: "images" } },
}));
vi.mock("@/lib/auth/request", () => ({
	getSessionForHeaders: mocks.session,
	getOrganizationForHeaders: mocks.organization,
}));
vi.mock("@/lib/storage/s3", () => ({ uploadImageObject: mocks.upload }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));

import { handleImageUpload } from "@/lib/storage/upload-handler";
import { MAX_IMAGE_UPLOAD_BYTES } from "@/lib/storage/upload-validation";

const userId = "30f1f256-cc27-49c9-ab35-09cef5b0bbed";
const organizationId = "143a058a-0853-44f1-93c7-d788f296c177";
const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
const jpeg = Uint8Array.from([255, 216, 255, 224, 0]);

function request({
	query = "kind=avatar",
	body = png,
	headers = {},
}: {
	query?: string;
	body?: Uint8Array;
	headers?: Record<string, string>;
} = {}) {
	return new Request("https://app.example.test/api/storage/upload?" + query, {
		method: "POST",
		headers: {
			origin: "https://app.example.test",
			"x-auth-user-id": userId,
			"content-type": "image/png",
			...headers,
		},
		body: new Blob([Uint8Array.from(body)]),
	});
}

describe.sequential("authenticated image uploads", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.session.mockResolvedValue({
			user: { id: userId },
			session: { activeOrganizationId: organizationId },
		});
		mocks.organization.mockResolvedValue({
			members: [{ userId, role: "owner" }],
		});
		mocks.upload.mockResolvedValue(undefined);
	});

	it("uploads an avatar under a server-generated owner key", async () => {
		const response = await handleImageUpload(request());
		expect(response.status).toBe(200);
		const result = await response.json();
		expect(result.path).toMatch(
			new RegExp("^" + userId + "-[a-f0-9-]+\\.png$"),
		);
		expect(mocks.upload).toHaveBeenCalledWith(
			result.path,
			"images",
			expect.any(Uint8Array),
			"image/png",
			expect.any(AbortSignal),
		);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
	});

	it("supports JPEG images with a matching extension and content type", async () => {
		const response = await handleImageUpload(
			request({
				body: jpeg,
				headers: { "content-type": "image/jpeg" },
			}),
		);
		expect(response.status).toBe(200);
		expect((await response.json()).path).toMatch(/\.jpg$/);
	});

	it("requires authentication", async () => {
		mocks.session.mockResolvedValue(null);
		expect((await handleImageUpload(request())).status).toBe(401);
		expect(mocks.upload).not.toHaveBeenCalled();
	});

	it.each(["https://evil.example", "null", ""])(
		"rejects an untrusted or missing origin: %s",
		async (origin) => {
			expect(
				(await handleImageUpload(request({ headers: { origin } }))).status,
			).toBe(403);
			expect(mocks.session).not.toHaveBeenCalled();
		},
	);

	it.each(["different-user", "anonymous", ""])(
		"rejects a stale or missing account binding: %s",
		async (value) => {
			expect(
				(
					await handleImageUpload(
						request({
							headers: { "x-auth-user-id": value },
						}),
					)
				).status,
			).toBe(409);
			expect(mocks.upload).not.toHaveBeenCalled();
		},
	);

	it("rejects an unsupported upload kind", async () => {
		expect(
			(await handleImageUpload(request({ query: "kind=arbitrary" }))).status,
		).toBe(400);
	});

	it.each(["image/svg+xml", "text/html", "application/octet-stream"])(
		"rejects unsupported content type %s",
		async (contentType) => {
			expect(
				(
					await handleImageUpload(
						request({
							headers: { "content-type": contentType },
						}),
					)
				).status,
			).toBe(415);
			expect(mocks.upload).not.toHaveBeenCalled();
		},
	);

	it("checks image signatures instead of trusting the content type", async () => {
		expect(
			(
				await handleImageUpload(
					request({
						body: new TextEncoder().encode("<script>not an image</script>"),
					}),
				)
			).status,
		).toBe(415);
		expect(mocks.upload).not.toHaveBeenCalled();
	});

	it("rejects oversized declared bodies before reading them", async () => {
		expect(
			(
				await handleImageUpload(
					request({
						headers: { "content-length": String(MAX_IMAGE_UPLOAD_BYTES + 1) },
					}),
				)
			).status,
		).toBe(413);
		expect(mocks.upload).not.toHaveBeenCalled();
	});

	it("bounds the actual body when content length is omitted or false", async () => {
		for (const headers of [{}, { "content-length": "0" }]) {
			expect(
				(
					await handleImageUpload(
						request({
							body: new Uint8Array(MAX_IMAGE_UPLOAD_BYTES + 1),
							headers,
						}),
					)
				).status,
			).toBe(413);
		}
		expect(mocks.upload).not.toHaveBeenCalled();
	});

	it("rejects an empty image", async () => {
		expect(
			(await handleImageUpload(request({ body: new Uint8Array() }))).status,
		).toBe(400);
	});

	it("limits logo uploads to owners and admins of the active organization", async () => {
		mocks.organization.mockResolvedValue({
			members: [{ userId, role: "member" }],
		});
		expect(
			(
				await handleImageUpload(
					request({
						query: "kind=organization-logo&organizationId=" + organizationId,
					}),
				)
			).status,
		).toBe(403);
		expect(mocks.upload).not.toHaveBeenCalled();
	});

	it("does not use an organization that the current user cannot access", async () => {
		mocks.organization.mockResolvedValue(null);
		expect(
			(
				await handleImageUpload(
					request({
						query: "kind=organization-logo&organizationId=" + organizationId,
					}),
				)
			).status,
		).toBe(403);
	});

	it("rejects an organization switch in another tab", async () => {
		expect(
			(
				await handleImageUpload(
					request({
						query: "kind=organization-logo&organizationId=different-org",
					}),
				)
			).status,
		).toBe(409);
		expect(mocks.organization).not.toHaveBeenCalled();
	});

	it("scopes an authorized logo to its organization", async () => {
		const response = await handleImageUpload(
			request({
				query: "kind=organization-logo&organizationId=" + organizationId,
			}),
		);
		expect(response.status).toBe(200);
		expect((await response.json()).path).toMatch(
			new RegExp("^logo-" + organizationId + "-"),
		);
	});

	it("keeps provider failures private", async () => {
		mocks.upload.mockRejectedValue(new Error("sensitive upstream details"));
		const response = await handleImageUpload(request());
		expect(response.status).toBe(500);
		expect(await response.text()).not.toContain("sensitive upstream details");
	});

	it("bounds a stalled request body", async () => {
		vi.useFakeTimers();
		try {
			const body = new ReadableStream<Uint8Array>({ start() {} });
			const base = request();
			const stalled = new Request(base, {
				body,
				duplex: "half",
			} as RequestInit);
			const pending = handleImageUpload(stalled);
			await vi.advanceTimersByTimeAsync(15_001);
			expect((await pending).status).toBe(408);
			expect(mocks.upload).not.toHaveBeenCalled();
		} finally {
			vi.useRealTimers();
		}
	});
});
