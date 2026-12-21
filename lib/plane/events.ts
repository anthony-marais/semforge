import { createPublicKey, verify } from "node:crypto";

function pem(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`missing ${name}`);
	}
	return value.replace(/\\n/g, "\n").replace(/^"|"$/g, "");
}

export function verifyPlaneEventSignature(
	body: string,
	signature: string | null,
): boolean {
	if (!signature) return false;
	try {
		const key = createPublicKey(pem("PLANE_EVENTS_PUBLIC_KEY"));
		return verify(
			null,
			Buffer.from(body),
			key,
			Buffer.from(signature, "base64url"),
		);
	} catch {
		return false;
	}
}
