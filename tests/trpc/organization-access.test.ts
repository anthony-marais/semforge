import type { TRPCError } from "@trpc/server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { isExpectedTrpcError } from "@/lib/sentry/expected-errors";
import { createTRPCRouter, protectedOrganizationProcedure } from "@/trpc/init";
import { organizationRouter } from "@/trpc/routers/organization";

// Exercise production HTTP responses, where tRPC excludes development stacks.
const originalNodeEnv = vi.hoisted(() => {
	const original = process.env.NODE_ENV;
	vi.stubEnv("NODE_ENV", "production");
	return original;
});

const mocks = vi.hoisted(() => ({
	getSession: vi.fn(),
	getFullOrganization: vi.fn(),
	loggerError: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
	auth: {
		api: {
			getSession: mocks.getSession,
			getFullOrganization: mocks.getFullOrganization,
		},
	},
}));

vi.mock("@/lib/logger", () => ({
	logger: { error: mocks.loggerError, warn: vi.fn(), debug: vi.fn() },
}));

vi.unmock("@/lib/auth/request");

const organizationId = "10000000-0000-4000-8000-000000000001";
const otherOrganizationId = "10000000-0000-4000-8000-000000000002";
const userId = "20000000-0000-4000-8000-000000000001";
const organization = {
	id: organizationId,
	name: "Authorized organization",
	members: [{ userId, role: "owner" }],
};

const router = createTRPCRouter({
	organization: organizationRouter,
	activeOrganization: protectedOrganizationProcedure.query(({ ctx }) => ({
		id: ctx.organization.id,
	})),
});

// Preserve the database fixture's test-mode guard and other environment stubs.
vi.stubEnv("NODE_ENV", originalNodeEnv);

async function handleRequest(url: URL) {
	const errors: TRPCError[] = [];
	const response = await fetchRequestHandler({
		endpoint: "/api/trpc",
		req: new Request(url),
		router,
		createContext: () => ({
			headers: new Headers({ cookie: "test-session" }),
			ip: null,
			requestId: "organization-access-test",
			userAgent: "vitest",
		}),
		onError: ({ error }) => errors.push(error),
	});
	return { response, errors };
}

function requestOrganization(id: string) {
	const url = new URL("http://localhost/api/trpc/organization.get");
	url.searchParams.set("input", JSON.stringify({ json: { id } }));
	return handleRequest(url);
}

function membershipError() {
	return new APIError("FORBIDDEN", {
		code: "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION",
		message: "User is not a member of the organization",
	});
}

describe.sequential("organization access HTTP boundary", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.getSession.mockResolvedValue({
			user: { id: userId, email: "member@example.com", role: "user" },
			session: { activeOrganizationId: organizationId, impersonatedBy: null },
		});
		mocks.getFullOrganization.mockResolvedValue(organization);
	});

	it("returns organization data for an authorized member", async () => {
		const { response, errors } = await requestOrganization(organizationId);
		expect(response.status).toBe(200);
		expect((await response.json()).result.data.json).toEqual(organization);
		expect(errors).toEqual([]);
	});

	it.each([
		{ name: "revoked membership", error: membershipError() },
		{
			name: "missing organization",
			error: new APIError("BAD_REQUEST", {
				code: "ORGANIZATION_NOT_FOUND",
				message: "Organization not found",
			}),
		},
	])("returns a safe 404, not a 500, for $name", async ({ error }) => {
		mocks.getFullOrganization.mockRejectedValue(error);
		const { response, errors } = await requestOrganization(otherOrganizationId);
		const body = await response.json();

		expect(response.status).toBe(404);
		expect(body.error.json).toMatchObject({
			message: "Organization not found",
			data: { code: "NOT_FOUND", httpStatus: 404 },
		});
		expect(body.result).toBeUndefined();
		expect(mocks.loggerError).not.toHaveBeenCalled();
		expect(errors).toHaveLength(1);
		expect(
			isExpectedTrpcError(
				{
					exception: {
						values: [{ type: "TRPCError", value: errors[0]?.message }],
					},
				},
				{ originalException: errors[0] },
			),
		).toBe(true);
	});

	it("returns 404 when the lookup resolves to null", async () => {
		mocks.getFullOrganization.mockResolvedValue(null);
		const { response } = await requestOrganization(organizationId);
		expect(response.status).toBe(404);
	});

	it("also rejects revoked access in active-organization middleware", async () => {
		mocks.getFullOrganization.mockRejectedValue(membershipError());
		const { response } = await handleRequest(
			new URL("http://localhost/api/trpc/activeOrganization"),
		);

		expect(response.status).toBe(404);
		expect((await response.json()).error.json.data.code).toBe("NOT_FOUND");
		expect(mocks.loggerError).not.toHaveBeenCalled();
	});

	it("does not return organization data if the membership assertion fails", async () => {
		mocks.getFullOrganization.mockResolvedValue({
			...organization,
			members: [{ userId: "another-user", role: "owner" }],
		});
		const { response } = await requestOrganization(organizationId);

		expect(response.status).toBe(403);
		const body = await response.json();
		expect(body.error.json.data.code).toBe("FORBIDDEN");
		expect(body.result).toBeUndefined();
	});

	it("requires authentication before performing the organization lookup", async () => {
		mocks.getSession.mockResolvedValue(null);
		const { response } = await requestOrganization(organizationId);

		expect(response.status).toBe(401);
		expect(mocks.getFullOrganization).not.toHaveBeenCalled();
	});

	it("rejects malformed organization IDs before querying Better Auth", async () => {
		const { response } = await requestOrganization("not-a-uuid");

		expect(response.status).toBe(400);
		expect(mocks.getFullOrganization).not.toHaveBeenCalled();
	});

	it("keeps real lookup failures reportable and hides their details from clients", async () => {
		const failure = new Error(
			"database unavailable: private connection details",
		);
		mocks.getFullOrganization.mockRejectedValue(failure);
		const { response, errors } = await requestOrganization(organizationId);
		const body = await response.json();

		expect(response.status).toBe(500);
		expect(body.error.json).toMatchObject({
			message: "Something went wrong",
			data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 },
		});
		expect(JSON.stringify(body)).not.toContain("private connection details");
		expect(errors[0]?.cause).toBe(failure);
		expect(mocks.loggerError).toHaveBeenCalledWith(
			{ error: failure, organizationId },
			"Failed to get organization",
		);
		expect(
			isExpectedTrpcError(
				{
					exception: {
						values: [{ type: "TRPCError", value: errors[0]?.message }],
					},
				},
				{ originalException: errors[0] },
			),
		).toBe(false);
	});

	it("does not expose an inaccessible organization alongside an authorized batched lookup", async () => {
		mocks.getFullOrganization.mockImplementation(
			async ({ query }: { query: { organizationId: string } }) => {
				if (query.organizationId === organizationId) return organization;
				throw membershipError();
			},
		);
		const url = new URL(
			"http://localhost/api/trpc/organization.get,organization.get",
		);
		url.searchParams.set("batch", "1");
		url.searchParams.set(
			"input",
			JSON.stringify({
				0: { json: { id: organizationId } },
				1: { json: { id: otherOrganizationId } },
			}),
		);
		const { response } = await handleRequest(url);
		const body = await response.json();

		expect(response.status).toBe(207);
		expect(body[0].result.data.json).toEqual(organization);
		expect(body[1].error.json.data.code).toBe("NOT_FOUND");
		expect(body[1].result).toBeUndefined();
	});
});
