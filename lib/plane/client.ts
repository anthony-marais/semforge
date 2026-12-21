import { TRPCError } from "@trpc/server";

import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { signPlaneJwt } from "@/lib/plane/jwt";
import { toPlaneRole } from "@/lib/plane/roles";

const TENANT_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function newTenantId(): string {
	let out = "t";
	for (let i = 0; i < 11; i++) {
		out += TENANT_ALPHABET[Math.floor(Math.random() * TENANT_ALPHABET.length)];
	}
	return out;
}

function planeUrl(): string {
	return process.env.PLANE_API_URL ?? "http://localhost:8080";
}

export class PlaneHttpError extends Error {
	constructor(
		public status: number,
		public code: string,
		message: string,
	) {
		super(message);
	}
}

export async function planeRequest<T>(
	token: string,
	method: string,
	path: string,
	body?: unknown,
): Promise<T> {
	const response = await fetch(`${planeUrl()}${path}`, {
		method,
		headers: {
			Authorization: `Bearer ${token}`,
			...(body !== undefined ? { "Content-Type": "application/json" } : {}),
		},
		body: body !== undefined ? JSON.stringify(body) : undefined,
	});
	if (!response.ok) {
		let code = "PLANE_UNAVAILABLE";
		let message = response.statusText;
		try {
			const payload = (await response.json()) as {
				code?: string;
				message?: string;
			};
			code = payload.code ?? code;
			message = payload.message ?? message;
		} catch {
			// keep defaults
		}
		throw new PlaneHttpError(response.status, code, message);
	}
	if (response.status === 204) {
		return undefined as T;
	}
	const contentType = response.headers.get("content-type") ?? "";
	if (contentType.includes("application/json")) {
		return (await response.json()) as T;
	}
	return (await response.arrayBuffer()) as T;
}

export async function ensureOrganizationTenant(organizationId: string) {
	const organization = await prisma.organization.findUnique({
		where: { id: organizationId },
	});
	if (!organization) {
		throw new TRPCError({
			code: "NOT_FOUND",
			message: "Organization not found",
		});
	}
	let plane = organization.dataPlaneId
		? await prisma.dataPlane.findUnique({
				where: { id: organization.dataPlaneId },
			})
		: await prisma.dataPlane.findUnique({
				where: { slug: process.env.DEFAULT_DATA_PLANE_SLUG ?? "atelier" },
			});
	if (!plane) {
		plane = await prisma.dataPlane.create({
			data: {
				slug: process.env.DEFAULT_DATA_PLANE_SLUG ?? "atelier",
				baseUrl: planeUrl(),
				placement: "atelier",
			},
		});
	}
	const tenantId = organization.tenantId ?? newTenantId();
	if (!organization.tenantId || organization.dataPlaneId !== plane.id) {
		await prisma.organization.update({
			where: { id: organization.id },
			data: { tenantId, dataPlaneId: plane.id },
		});
	}
	return {
		organization: { ...organization, tenantId, dataPlaneId: plane.id },
		plane,
	};
}

export async function planeFor(input: {
	organizationId: string;
	userId: string;
	role: string;
	impersonatedBy?: string | null;
}) {
	const { organization } = await ensureOrganizationTenant(input.organizationId);
	const token = signPlaneJwt({
		tenant: organization.tenantId as string,
		sub: input.userId,
		role: toPlaneRole(input.role),
		act: input.impersonatedBy,
	});
	return {
		tenantId: organization.tenantId as string,
		token,
		request: <T>(method: string, path: string, body?: unknown) =>
			planeRequest<T>(token, method, path, body),
	};
}

export async function openTenant(input: {
	organizationId: string;
	userId: string;
	role: string;
}) {
	const plane = await planeFor(input);
	try {
		const result = await plane.request<{ status: string }>(
			"POST",
			"/v1/tenant",
		);
		await prisma.organization.update({
			where: { id: input.organizationId },
			data: { tenantStatus: result.status },
		});
		return result;
	} catch (error) {
		logger.error(
			{ error, organizationId: input.organizationId },
			"Failed to open tenant",
		);
		throw error;
	}
}

export function toTrpcError(error: unknown): never {
	if (error instanceof PlaneHttpError) {
		const code =
			error.status === 401
				? "UNAUTHORIZED"
				: error.status === 403
					? "FORBIDDEN"
					: error.status === 404
						? "NOT_FOUND"
						: "BAD_REQUEST";
		throw new TRPCError({ code, message: error.message });
	}
	throw error;
}
