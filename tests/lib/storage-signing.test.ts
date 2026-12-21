import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
	env: {
		S3_ENDPOINT: "https://s3.example.test",
		S3_REGION: "us-east-1",
		S3_ACCESS_KEY_ID: "test-access-key",
		S3_SECRET_ACCESS_KEY: "test-secret-key",
	},
}));

import { getSignedUploadUrl, getSignedUrl } from "@/lib/storage/s3";

describe("S3 URL signing", () => {
	it("signs uploads and downloads without contacting the storage service", async () => {
		const upload = new URL(
			await getSignedUploadUrl("avatars/user.jpg", "images"),
		);
		const download = new URL(
			await getSignedUrl("avatars/user.jpg", "images", 3600),
		);

		for (const url of [upload, download]) {
			expect(url.origin).toBe("https://s3.example.test");
			expect(url.pathname).toBe("/images/avatars/user.jpg");
			expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
		}
		expect(upload.searchParams.get("X-Amz-Expires")).toBe("60");
		expect(download.searchParams.get("X-Amz-Expires")).toBe("3600");
	});

	it("rejects traversal and absolute paths before signing", async () => {
		await expect(getSignedUploadUrl("../secret", "images")).rejects.toThrow(
			"path traversal",
		);
		await expect(getSignedUrl("/secret", "images", 60)).rejects.toThrow(
			"absolute paths",
		);
	});
});
