import "@tanstack/react-start/server-only";
import { randomUUID } from "node:crypto";

import { authConfig } from "@/config/auth.config";
import { storageConfig } from "@/config/storage.config";
import {
	ACCOUNT_CHANGED_MESSAGE,
	EXPECTED_ACCOUNT_HEADER,
} from "@/lib/auth/account-scope";
import { canUploadOrganizationLogo } from "@/lib/auth/organization-permissions";
import {
	getOrganizationForHeaders,
	getSessionForHeaders,
} from "@/lib/auth/request";
import { logger } from "@/lib/logger";
import { uploadImageObject } from "@/lib/storage/s3";
import {
	getImageContentType,
	MAX_IMAGE_UPLOAD_BYTES,
} from "@/lib/storage/upload-validation";

class UploadError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

async function readImageBody(request: Request): Promise<Uint8Array> {
	const contentLength = request.headers.get("content-length");
	if (contentLength !== null) {
		const length = Number(contentLength);
		if (!Number.isSafeInteger(length) || length < 0) {
			throw new UploadError(400, "Invalid content length.");
		}
		if (length > MAX_IMAGE_UPLOAD_BYTES) {
			throw new UploadError(413, "Images must not exceed 2 MB.");
		}
	}
	if (!request.body) {
		throw new UploadError(400, "An image is required.");
	}

	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		void reader.cancel().catch(() => undefined);
	}, 15_000);

	try {
		while (true) {
			const chunk = await reader.read();
			if (timedOut) {
				throw new UploadError(408, "The image upload timed out.");
			}
			if (chunk.done) break;
			size += chunk.value.byteLength;
			if (size > MAX_IMAGE_UPLOAD_BYTES) {
				await reader.cancel();
				throw new UploadError(413, "Images must not exceed 2 MB.");
			}
			chunks.push(chunk.value);
		}
	} finally {
		clearTimeout(timer);
		reader.releaseLock();
	}
	if (size === 0) {
		throw new UploadError(400, "An image is required.");
	}
	return Buffer.concat(chunks, size);
}

export async function handleImageUpload(request: Request): Promise<Response> {
	try {
		const origin = request.headers.get("origin");
		if (!origin || !authConfig.trustedOrigins.includes(origin)) {
			throw new UploadError(403, "Invalid request origin.");
		}

		const session = await getSessionForHeaders(request.headers);
		if (!session) {
			throw new UploadError(401, "Authentication required.");
		}
		if (request.headers.get(EXPECTED_ACCOUNT_HEADER) !== session.user.id) {
			throw new UploadError(409, ACCOUNT_CHANGED_MESSAGE);
		}

		const query = new URL(request.url).searchParams;
		const kind = query.get("kind");
		if (kind !== "avatar" && kind !== "organization-logo") {
			throw new UploadError(400, "Invalid upload kind.");
		}

		let organizationId: string | null = null;
		if (kind === "organization-logo") {
			organizationId = session.session.activeOrganizationId ?? null;
			if (!organizationId || query.get("organizationId") !== organizationId) {
				throw new UploadError(
					409,
					"Your organization changed. Reload this page.",
				);
			}
			const organization = await getOrganizationForHeaders(
				organizationId,
				request.headers,
			);
			const membership = organization?.members.find(
				(member) => member.userId === session.user.id,
			);
			if (!canUploadOrganizationLogo(membership?.role)) {
				throw new UploadError(
					403,
					"Only organization owners and admins can upload logos.",
				);
			}
		}

		const declaredType = request.headers
			.get("content-type")
			?.split(";")[0]
			?.trim();
		if (declaredType !== "image/png" && declaredType !== "image/jpeg") {
			throw new UploadError(415, "Only PNG and JPEG images are supported.");
		}
		const bytes = await readImageBody(request);
		const contentType = getImageContentType(bytes);
		if (contentType !== declaredType) {
			throw new UploadError(
				415,
				"The image content does not match its file type.",
			);
		}
		const extension = contentType === "image/png" ? ".png" : ".jpg";
		const path =
			(organizationId ? "logo-" + organizationId : session.user.id) +
			"-" +
			randomUUID() +
			extension;

		await uploadImageObject(
			path,
			storageConfig.bucketNames.images,
			bytes,
			contentType,
			request.signal,
		);
		return Response.json(
			{ path },
			{ headers: { "Cache-Control": "no-store" } },
		);
	} catch (error) {
		if (error instanceof UploadError) {
			return Response.json(
				{ error: error.message },
				{ status: error.status, headers: { "Cache-Control": "no-store" } },
			);
		}
		logger.error(
			{ errorName: error instanceof Error ? error.name : "UnknownError" },
			"Image upload failed",
		);
		return Response.json(
			{ error: "Could not upload image. Please try again." },
			{ status: 500, headers: { "Cache-Control": "no-store" } },
		);
	}
}
