import { describe, expect, it } from "vitest";

import {
	ACCOUNT_CHANGED_MESSAGE,
	ANONYMOUS_ACCOUNT,
	matchesAccountScope,
} from "@/lib/auth/account-scope";

import {
	authTestPassword,
	AuthCookieJar,
	createTwoFactorFixture,
} from "../support/auth-fixture";

async function fixture() {
	const f = await createTwoFactorFixture();
	const ownerId = String(f.database.user?.[0]?.id);
	const second = await f.request("/sign-up/email", {
		name: "Second user",
		email: "second@example.com",
		password: authTestPassword,
	});
	const secondCookie = new AuthCookieJar().store(second).cookie;
	const secondId = String(
		f.database.user?.find((user) => user.email === "second@example.com")?.id,
	);
	return { ...f, ownerId, secondCookie, secondId };
}

describe("stale-tab account binding", () => {
	it("rejects account changes from a stale document without modifying the current account", async () => {
		const f = await fixture();
		const result = await f.request(
			"/update-user",
			{ name: "Must not change" },
			f.secondCookie,
			undefined,
			f.ownerId,
		);
		expect(result.status).toBe(409);
		expect(await result.json()).toMatchObject({
			code: "ACTIVE_ACCOUNT_CHANGED",
			message: ACCOUNT_CHANGED_MESSAGE,
		});
		expect(f.database.user?.find((user) => user.id === f.secondId)?.name).toBe(
			"Second user",
		);
	});
	it("does not sign out the account established in another tab", async () => {
		const f = await fixture();
		const result = await f.request(
			"/sign-out",
			{},
			f.secondCookie,
			undefined,
			f.ownerId,
		);
		expect(result.status).toBe(409);
		expect(
			await (await f.request("/get-session", undefined, f.secondCookie)).json(),
		).not.toBeNull();
	});
	it("does not let a stale tab discover a different signed-in account", async () => {
		const f = await fixture();
		const response = await f.request(
			"/get-session",
			undefined,
			f.secondCookie,
			undefined,
			f.ownerId,
		);
		expect(response.status).toBe(409);
		expect(await response.json()).toMatchObject({
			code: "ACTIVE_ACCOUNT_CHANGED",
		});
	});
	it("rejects cancellation from an anonymous document after another account signs in", async () => {
		const f = await fixture();
		const result = await f.request(
			"/two-factor/cancel",
			{},
			f.secondCookie,
			undefined,
			ANONYMOUS_ACCOUNT,
		);
		expect(result.status).toBe(409);
		expect(
			await (
				await f.request("/two-factor/challenge", undefined, f.challenge.cookie)
			).json(),
		).toEqual({ pending: true });
	});
	it("allows verification and cancellation for a still-anonymous challenge", async () => {
		const f = await fixture();
		expect(
			(
				await f.request(
					"/two-factor/cancel",
					{},
					f.challenge.cookie,
					undefined,
					ANONYMOUS_ACCOUNT,
				)
			).status,
		).toBe(200);
		const newChallenge = new AuthCookieJar().store(await f.signIn());
		expect(
			(
				await f.request(
					"/two-factor/verify-backup-code",
					{ code: f.backupCodes[0] },
					newChallenge.cookie,
					undefined,
					ANONYMOUS_ACCOUNT,
				)
			).status,
		).toBe(200);
	});
	it("permits the current account and leaves server/non-browser calls compatible", async () => {
		const f = await fixture();
		expect(
			(
				await f.request(
					"/update-user",
					{ name: "Updated" },
					f.secondCookie,
					undefined,
					f.secondId,
				)
			).status,
		).toBe(200);
		expect(
			(
				await f.request(
					"/update-user",
					{ name: "Server update" },
					f.secondCookie,
				)
			).status,
		).toBe(200);
	});
	it("permits an explicit new sign-in and already-signed-out recovery", async () => {
		const f = await fixture();
		const result = await f.request(
			"/sign-in/email",
			{ email: "second@example.com", password: authTestPassword },
			"",
			undefined,
			ANONYMOUS_ACCOUNT,
		);
		expect(result.status).toBe(200);
		expect(
			(await f.request("/sign-out", {}, "", undefined, f.ownerId)).status,
		).toBe(200);
	});
	it.each([
		[undefined, "user", true],
		[null, "user", true],
		["user", "user", true],
		["user", "other", false],
		[ANONYMOUS_ACCOUNT, null, true],
		[ANONYMOUS_ACCOUNT, "user", false],
		["user", null, false],
		["", "user", false],
	] as const)("matches %s against %s: %s", (expected, actual, result) => {
		expect(matchesAccountScope(expected, actual)).toBe(result);
	});
});
