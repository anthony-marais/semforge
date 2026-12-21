import { describe, expect, it } from "vitest";

import { createTwoFactorFixture, AuthCookieJar } from "../support/auth-fixture";

describe("two-factor challenge cancellation", () => {
	it("removes the real signed challenge and its attempt counter", async () => {
		const f = await createTwoFactorFixture();
		expect(
			f.database.verification?.filter((row) =>
				String(row.identifier).startsWith("2fa-"),
			),
		).toHaveLength(2);
		const oldCookie = f.challenge.cookie;
		const result = await f.request("/two-factor/cancel", {}, oldCookie);
		expect(result.status).toBe(200);
		expect(await result.json()).toEqual({ cancelled: true });
		expect(
			f.database.verification?.filter((row) =>
				String(row.identifier).startsWith("2fa-"),
			),
		).toHaveLength(0);
		expect(f.challenge.store(result).cookie).not.toContain("two_factor=");
		const replay = await f.request(
			"/two-factor/verify-backup-code",
			{ code: f.backupCodes[0] },
			oldCookie,
		);
		expect(replay.status).toBe(401);
	});

	it("is idempotent without a challenge and rejects cross-origin cancellation", async () => {
		const f = await createTwoFactorFixture();
		expect((await f.request("/two-factor/cancel", {})).status).toBe(200);
		expect(
			(
				await f.request(
					"/two-factor/cancel",
					{},
					f.challenge.cookie,
					"https://untrusted.example",
				)
			).status,
		).toBe(403);
		expect(
			f.database.verification?.filter((row) =>
				String(row.identifier).startsWith("2fa-"),
			),
		).toHaveLength(2);
	});

	it("cannot cancel another challenge with an unsigned cookie", async () => {
		const f = await createTwoFactorFixture();
		const identifier = f.database.verification?.find(
			(row) =>
				String(row.identifier).startsWith("2fa-") &&
				!String(row.identifier).startsWith("2fa-attempts-"),
		)?.identifier;
		await f.request(
			"/two-factor/cancel",
			{},
			`better-auth.two_factor=${String(identifier)}`,
		);
		const valid = await f.request(
			"/two-factor/verify-backup-code",
			{ code: f.backupCodes[0] },
			f.challenge.cookie,
		);
		expect(valid.status).toBe(200);
		expect(new AuthCookieJar().store(valid).cookie).toContain("session_token=");
	});

	it("does not invalidate an unrelated signed-in session", async () => {
		const f = await createTwoFactorFixture();
		const verified = await f.request(
			"/two-factor/verify-backup-code",
			{ code: f.backupCodes[0] },
			f.challenge.cookie,
		);
		const session = new AuthCookieJar().store(verified);
		await f.request("/two-factor/cancel", {}, session.cookie);
		expect(
			await (await f.request("/get-session", undefined, session.cookie)).json(),
		).not.toBeNull();
	});
});

describe("two-factor challenge status", () => {
	it("reports only a signed, live challenge with an attempt counter", async () => {
		const f = await createTwoFactorFixture();
		const status = (cookie = f.challenge.cookie) =>
			f.request("/two-factor/challenge", undefined, cookie);
		expect(await (await status("")).json()).toEqual({ pending: false });
		expect(await (await status()).json()).toEqual({ pending: true });
		for (const row of f.database.verification ?? [])
			row.expiresAt = new Date(0);
		expect(await (await status()).json()).toEqual({ pending: false });
	});
	it("does not offer verification after cancellation", async () => {
		const f = await createTwoFactorFixture();
		await f.request("/two-factor/cancel", {}, f.challenge.cookie);
		expect(
			await (
				await f.request("/two-factor/challenge", undefined, f.challenge.cookie)
			).json(),
		).toEqual({ pending: false });
	});
});
