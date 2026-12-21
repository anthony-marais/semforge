export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024;

export type ImageUploadKind = "avatar" | "organization-logo";
export type ImageContentType = "image/png" | "image/jpeg";

export function getImageContentType(
	bytes: Uint8Array,
): ImageContentType | null {
	const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
	if (
		bytes.length >= pngSignature.length &&
		pngSignature.every((value, index) => bytes[index] === value)
	) {
		return "image/png";
	}
	if (
		bytes.length >= 3 &&
		bytes[0] === 255 &&
		bytes[1] === 216 &&
		bytes[2] === 255
	) {
		return "image/jpeg";
	}
	return null;
}
