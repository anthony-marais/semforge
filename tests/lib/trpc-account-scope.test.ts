import { beforeEach, describe, expect, it, vi } from "vitest";

import { ACCOUNT_CHANGED_MESSAGE } from "@/lib/auth/account-scope";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { userRouter } from "@/trpc/routers/user";

const state = vi.hoisted(() => ({ getSession: vi.fn(), write: vi.fn() }));
vi.mock("@/lib/auth/request", () => ({
	getSessionForHeaders: state.getSession,
	getActiveSessionsForHeaders: vi.fn(),
	getUserAccountsForHeaders: vi.fn(),
	assertUserIsOrgMemberForHeaders: vi.fn(),
}));

const router = createTRPCRouter({
	read: protectedProcedure.query(() => "private-data"),
	write: protectedProcedure.mutation(() => {
		state.write();
		return true;
	}),
});
const context = (expectedUserId?: string) => ({
	headers: new Headers(
		expectedUserId ? { "x-auth-user-id": expectedUserId } : undefined,
	),
	userAgent: null,
	ip: null,
	requestId: null,
});
beforeEach(() => {
	state.getSession.mockResolvedValue({
		user: { id: "current-user", role: "user" },
		session: { id: "session-id", activeOrganizationId: null },
	});
	state.write.mockReset();
});
describe("tRPC account scope enforcement", { concurrent: false }, () => {
	it("returns null after revocation so stale session UI can clear", async () => {
		state.getSession.mockResolvedValue(null);
		expect(
			await userRouter.createCaller(context("previous-user")).getSession(),
		).toBeNull();
	});
	it("reports an expired private session as unauthorized", async () => {
		state.getSession.mockResolvedValue(null);
		await expect(
			router.createCaller(context("previous-user")).read(),
		).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	});
	it("rejects a stale mutation before its side effects", async () => {
		await expect(
			router.createCaller(context("old-user")).write(),
		).rejects.toMatchObject({
			code: "CONFLICT",
			message: ACCOUNT_CHANGED_MESSAGE,
		});
		expect(state.write).not.toHaveBeenCalled();
	});
	it("rejects stale private reads", async () => {
		await expect(
			router.createCaller(context("old-user")).read(),
		).rejects.toMatchObject({ code: "CONFLICT" });
	});
	it("does not silently replace a stale tab's session with another user's", async () => {
		await expect(
			userRouter.createCaller(context("old-user")).getSession(),
		).rejects.toMatchObject({ code: "CONFLICT" });
	});
	it("permits current-account and internal callers", async () => {
		expect(await router.createCaller(context("current-user")).write()).toBe(
			true,
		);
		expect(await router.createCaller(context()).read()).toBe("private-data");
	});
	it("keeps anonymous session discovery working", async () => {
		state.getSession.mockResolvedValue(null);
		expect(
			await userRouter.createCaller(context("anonymous")).getSession(),
		).toBeNull();
	});
});
