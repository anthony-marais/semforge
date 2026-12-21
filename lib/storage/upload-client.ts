import { getAccountScopeHeaders } from "@/lib/auth/account-scope-client";
import {
	MAX_IMAGE_UPLOAD_BYTES,
	type ImageUploadKind,
} from "@/lib/storage/upload-validation";

export async function uploadImage(
	image: Blob,
	options: { kind: ImageUploadKind; organizationId?: string },
): Promise<string> {
	if (image.size === 0 || image.size > MAX_IMAGE_UPLOAD_BYTES) {
		throw new Error("Images must be between 1 byte and 2 MB.");
	}

	const query = new URLSearchParams({ kind: options.kind });
	if (options.organizationId) {
		query.set("organizationId", options.organizationId);
	}

	const response = await fetch("/api/storage/upload?" + query.toString(), {
		method: "POST",
		credentials: "same-origin",
		headers: {
			...getAccountScopeHeaders(),
			"Content-Type": image.type || "image/png",
		},
		body: image,
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) {
		throw new Error("Could not upload image. Please try again.");
	}

	const result: unknown = await response.json();
	if (
		!result ||
		typeof result !== "object" ||
		!("path" in result) ||
		typeof result.path !== "string"
	) {
		throw new Error("Invalid upload response.");
	}
	return result.path;
}
