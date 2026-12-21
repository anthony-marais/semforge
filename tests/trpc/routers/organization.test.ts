import { describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/db";
import { createTestTRPCContext } from "@/tests/support/trpc-utils";
import { createCallerFactory } from "@/trpc/init";
import { appRouter } from "@/trpc/routers/app";

// Define a consistent test user
const testUser = {
	id: "00000000-0000-0000-0000-000000000000",
	email: "test@example.com",
	name: "Test User",
	role: "user",
	emailVerified: true,
	createdAt: new Date(),
	updatedAt: new Date(),
	image: null,
	username: "test",
	banned: false,
	banReason: null,
	banExpires: null,
	onboardingComplete: false,
	twoFactorEnabled: false,
};

// The protected procedure obtains its session from request headers.
vi.mock("@/lib/auth/request", () => ({
	getSessionForHeaders: async () => ({
		user: testUser,
		session: {
			id: "test-session-id",
			userId: testUser.id,
			expiresAt: new Date(Date.now() + 1000 * 60 * 60),
			activeOrganizationId: null,
			token: "test-token",
			createdAt: new Date(),
			updatedAt: new Date(),
			ipAddress: null,
			userAgent: null,
			impersonatedBy: null,
		},
	}),
	assertUserIsOrgMemberForHeaders: () => {
		throw new Error("Not used by organization.list");
	},
}));

async function ensureTestUserInDb() {
	const email = testUser.email;
	const userByEmail = await prisma.user.findUnique({
		where: { email },
		select: { id: true },
	});
	if (!userByEmail) {
		await prisma.user.create({
			data: {
				id: testUser.id,
				email: testUser.email,
				name: testUser.name,
				emailVerified: true,
				createdAt: testUser.createdAt,
				updatedAt: testUser.updatedAt,
				image: null,
				username: "test",
				role: "user",
				banned: false,
				banReason: null,
				banExpires: null,
				onboardingComplete: false,
			},
		});
	}
}

describe("organizationRouter", () => {
	describe("getAll", () => {
		it("returns all organizations for the user", async () => {
			await ensureTestUserInDb();
			const organization = await prisma.organization.create({
				data: { name: "Test organization", slug: "test-organization" },
			});
			await prisma.member.create({
				data: {
					organizationId: organization.id,
					userId: testUser.id,
					role: "owner",
				},
			});
			const ctx = createTestTRPCContext(testUser);
			const caller = createCallerFactory(appRouter)(ctx);
			const result = await caller.organization.list();
			expect(result).toEqual([
				expect.objectContaining({
					id: organization.id,
					name: "Test organization",
					membersCount: 1,
				}),
			]);
		});
	});
});
