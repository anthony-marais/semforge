import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchAuthResponse } from "@/lib/auth/request-timeout";

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});
describe("auth request deadlines", { concurrent: false }, () => {
	it("preserves response identity, cookies, status and the unread body", async () => {
		const response = Response.json(
			{ saved: true },
			{
				status: 207,
				headers: {
					"set-cookie": "session=test; HttpOnly",
					"x-request-id": "test",
				},
			},
		);
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
		const result = await fetchAuthResponse("http://localhost/api/auth/test");
		expect(result).toBe(response);
		expect(result.status).toBe(207);
		expect(result.headers.get("set-cookie")).toBe("session=test; HttpOnly");
		expect(result.bodyUsed).toBe(false);
		expect(await result.json()).toEqual({ saved: true });
	});

	it("bounds stalled headers even when the transport ignores abort", async () => {
		vi.useFakeTimers();
		let signal: AbortSignal | null | undefined;
		vi.stubGlobal(
			"fetch",
			vi.fn((_input, options?: RequestInit) => {
				signal = options?.signal;
				return new Promise<Response>(() => {});
			}),
		);
		const failure = fetchAuthResponse(
			"http://localhost/test",
			undefined,
			10,
		).catch((error: unknown) => error);
		await vi.advanceTimersByTimeAsync(10);
		expect(await failure).toMatchObject({
			message: expect.stringContaining("too long"),
		});
		expect(signal?.aborted).toBe(true);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("keeps the deadline active while the response body stalls", async () => {
		vi.useFakeTimers();
		vi.stubGlobal(
			"fetch",
			vi
				.fn()
				.mockResolvedValue(new Response(new ReadableStream({ start() {} }))),
		);
		const failure = fetchAuthResponse(
			"http://localhost/test",
			undefined,
			10,
		).catch((error: unknown) => error);
		await vi.advanceTimersByTimeAsync(10);
		expect(await failure).toMatchObject({
			message: expect.stringContaining("too long"),
		});
	});

	it("forwards caller cancellation and preserves its reason", async () => {
		const caller = new AbortController();
		const reason = new DOMException("Cancelled by caller", "AbortError");
		vi.stubGlobal(
			"fetch",
			vi.fn(() => new Promise<Response>(() => {})),
		);
		const pending = fetchAuthResponse("http://localhost/test", {
			signal: caller.signal,
		}).catch((error: unknown) => error);
		caller.abort(reason);
		expect(await pending).toBe(reason);
	});
	it("does not start a request that was already cancelled", async () => {
		const caller = new AbortController();
		caller.abort();
		const fetcher = vi.fn();
		vi.stubGlobal("fetch", fetcher);
		await expect(
			fetchAuthResponse("http://localhost/test", { signal: caller.signal }),
		).rejects.toMatchObject({ name: "AbortError" });
		expect(fetcher).not.toHaveBeenCalled();
	});
	it("inherits a Request object's cancellation signal", async () => {
		const caller = new AbortController();
		vi.stubGlobal(
			"fetch",
			vi.fn(() => new Promise<Response>(() => {})),
		);
		const pending = fetchAuthResponse(
			new Request("http://localhost/test", { signal: caller.signal }),
		).catch((error: unknown) => error);
		caller.abort();
		expect(await pending).toMatchObject({ name: "AbortError" });
	});
	it("preserves transport errors and removes listeners", async () => {
		const caller = new AbortController();
		const remove = vi.spyOn(caller.signal, "removeEventListener");
		const error = new TypeError("Network failure");
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));
		await expect(
			fetchAuthResponse("http://localhost/test", { signal: caller.signal }),
		).rejects.toBe(error);
		expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
	});
	it("does not abort successful requests after their deadline", async () => {
		let signal: AbortSignal | null | undefined;
		vi.stubGlobal(
			"fetch",
			vi.fn((_input, options?: RequestInit) => {
				signal = options?.signal;
				return Promise.resolve(Response.json({ success: true }));
			}),
		);
		await fetchAuthResponse("http://localhost/test", undefined, 100);
		await new Promise((resolve) => setTimeout(resolve, 110));
		expect(signal?.aborted).toBe(false);
	});
});
