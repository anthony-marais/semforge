import { createPrivateKey, randomUUID, sign } from "node:crypto";

import type { PlaneRole } from "@/lib/plane/roles";

function pem(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`missing ${name}`);
	}
	return value.replace(/\\n/g, "\n").replace(/^"|"$/g, "");
}

function b64url(value: Buffer | string): string {
	return Buffer.from(value).toString("base64url");
}

export function signPlaneJwt(input: {
	tenant: string;
	sub: string;
	role: PlaneRole;
	act?: string | null;
}): string {
	const now = Math.floor(Date.now() / 1000);
	const header = b64url(
		JSON.stringify({
			alg: "EdDSA",
			kid: process.env.CONTROL_PLANE_JWT_KID ?? "atelier",
			typ: "JWT",
		}),
	);
	const payload = b64url(
		JSON.stringify({
			iss: process.env.CONTROL_PLANE_JWT_ISSUER ?? "http://localhost:3000",
			aud: "data-plane",
			sub: input.sub,
			tenant: input.tenant,
			role: input.role,
			...(input.act ? { act: input.act } : {}),
			iat: now,
			exp: now + 300,
			jti: randomUUID(),
		}),
	);
	const data = `${header}.${payload}`;
	const key = createPrivateKey(pem("CONTROL_PLANE_JWT_PRIVATE_KEY"));
	const signature = sign(null, Buffer.from(data), key);
	return `${data}.${b64url(signature)}`;
}
