import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	getFullOrganization: vi.fn(),
	loggerError: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
	auth: {
		api: {
			getFullOrganization: mocks.getFullOrganization,
		},
	},
}));

vi.mock("@/lib/logger", () => ({
	logger: {
		error: mocks.loggerError,
	},
}));

vi.unmock("@/lib/auth/request");

describe.sequential("getOrganizationForHeaders", () => {
	beforeEach(() => {
		vi.resetModules();
		vi.clearAllMocks();
		mocks.getFullOrganization.mockResolvedValue(null);
	});

	it("returns null when Better Auth confirms that the organization is missing", async () => {
		const { getOrganizationForHeaders } = await import("@/lib/auth/request");

		await expect(
			getOrganizationForHeaders("missing-org", new Headers()),
		).resolves.toBeNull();
		expect(mocks.loggerError).not.toHaveBeenCalled();
	});

	it.each([
		{
			name: "missing organization (400)",
			error: new APIError("BAD_REQUEST", {
				code: "ORGANIZATION_NOT_FOUND",
				message: "Organization not found",
			}),
		},
		{
			name: "missing organization (404)",
			error: new APIError("NOT_FOUND", {
				code: "ORGANIZATION_NOT_FOUND",
				message: "Organization not found",
			}),
		},
		{
			name: "revoked or missing membership",
			error: new APIError("FORBIDDEN", {
				code: "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION",
				message: "User is not a member of the organization",
			}),
		},
		{
			name: "API error from another module instance",
			error: Object.assign(
				new Error("User is not a member of the organization"),
				{
					name: "APIError",
					status: "FORBIDDEN",
					body: { code: "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION" },
				},
			),
		},
	])("returns null without error logging for $name", async ({ error }) => {
		mocks.getFullOrganization.mockRejectedValue(error);
		const { getOrganizationForHeaders } = await import("@/lib/auth/request");

		await expect(
			getOrganizationForHeaders("org-id", new Headers()),
		).resolves.toBeNull();
		expect(mocks.loggerError).not.toHaveBeenCalled();
	});

	it.each([
		new APIError("INTERNAL_SERVER_ERROR", {
			code: "ORGANIZATION_NOT_FOUND",
			message: "Database query failed",
		}),
		new APIError("INTERNAL_SERVER_ERROR", {
			code: "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION",
			message: "Database query failed",
		}),
		new APIError("FORBIDDEN", {
			code: "UNEXPECTED_POLICY_FAILURE",
			message: "User is not a member of the organization",
		}),
		new APIError("FORBIDDEN", {
			message: "User is not a member of the organization",
		}),
		new Error("User is not a member of the organization"),
	])("does not hide unexpected failures: %s", async (error) => {
		mocks.getFullOrganization.mockRejectedValue(error);
		const { getOrganizationForHeaders } = await import("@/lib/auth/request");

		await expect(
			getOrganizationForHeaders("org-id", new Headers()),
		).rejects.toBe(error);
		expect(mocks.loggerError).toHaveBeenCalledWith(
			{ error, organizationId: "org-id" },
			"Failed to get organization",
		);
	});

	it("returns NOT_FOUND for inaccessible organizations without exposing their existence", async () => {
		mocks.getFullOrganization.mockRejectedValue(
			new APIError("FORBIDDEN", {
				code: "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION",
				message: "User is not a member of the organization",
			}),
		);
		const { assertUserIsOrgMemberForHeaders } =
			await import("@/lib/auth/request");

		await expect(
			assertUserIsOrgMemberForHeaders("org-id", "user-id", new Headers()),
		).rejects.toMatchObject({
			code: "NOT_FOUND",
			message: "Organization not found",
		});
		expect(mocks.loggerError).not.toHaveBeenCalled();
	});

	it("returns the organization and membership for an authorized user", async () => {
		const membership = { userId: "user-id", role: "owner" };
		const organization = { id: "org-id", members: [membership] };
		mocks.getFullOrganization.mockResolvedValue(organization);
		const { assertUserIsOrgMemberForHeaders } =
			await import("@/lib/auth/request");

		await expect(
			assertUserIsOrgMemberForHeaders("org-id", "user-id", new Headers()),
		).resolves.toEqual({
			organization,
			membership,
		});
		expect(mocks.getFullOrganization).toHaveBeenCalledWith({
			query: { organizationId: "org-id" },
			headers: expect.any(Headers),
		});
	});

	it("still rejects a returned organization that does not contain the requested user", async () => {
		mocks.getFullOrganization.mockResolvedValue({
			id: "org-id",
			members: [{ userId: "other-user", role: "owner" }],
		});
		const { assertUserIsOrgMemberForHeaders } =
			await import("@/lib/auth/request");

		await expect(
			assertUserIsOrgMemberForHeaders("org-id", "user-id", new Headers()),
		).rejects.toMatchObject({
			code: "FORBIDDEN",
			message: "Not a member of the organization",
		});
	});

	it("logs and propagates transient lookup failures", async () => {
		const transientError = new Error("database unavailable");
		mocks.getFullOrganization.mockRejectedValue(transientError);
		const { getOrganizationForHeaders } = await import("@/lib/auth/request");

		await expect(
			getOrganizationForHeaders("org-id", new Headers()),
		).rejects.toBe(transientError);
		expect(mocks.loggerError).toHaveBeenCalledWith(
			{ error: transientError, organizationId: "org-id" },
			"Failed to get organization",
		);
	});

	it("does not turn a transient membership lookup failure into NOT_FOUND", async () => {
		const transientError = new Error("auth API unavailable");
		mocks.getFullOrganization.mockRejectedValue(transientError);
		const { assertUserIsOrgMemberForHeaders } =
			await import("@/lib/auth/request");

		await expect(
			assertUserIsOrgMemberForHeaders("org-id", "user-id", new Headers()),
		).rejects.toBe(transientError);
	});
});
