import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/auth/request", () => ({
	getSessionForHeaders: state.getSession,
	assertUserIsOrgMemberForHeaders: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/billing/credits", () => ({
	CreditError: class CreditError extends Error {},
	InsufficientCreditsError: class InsufficientCreditsError extends Error {},
	calculateCreditCost: vi.fn(),
	consumeCredits: vi.fn(),
	estimateCreditCost: vi.fn(),
	getCreditBalance: vi.fn(),
	logFailedDeduction: vi.fn(),
}));
vi.mock("@ai-sdk/openai", async () => {
	const { simulateReadableStream } = await import("ai");
	const { MockLanguageModelV4 } = await import("ai/test");
	const model = new MockLanguageModelV4({
		doStream: async () => ({
			stream: simulateReadableStream({
				chunks: [
					{ type: "text-start", id: "text-1" },
					{ type: "text-delta", id: "text-1", delta: "Hello from mock" },
					{ type: "text-end", id: "text-1" },
					{
						type: "finish",
						finishReason: { unified: "stop", raw: undefined },
						logprobs: undefined,
						usage: {
							inputTokens: {
								total: 3,
								noCache: 3,
								cacheRead: undefined,
								cacheWrite: undefined,
							},
							outputTokens: {
								total: 3,
								text: 3,
								reasoning: undefined,
							},
						},
					},
				],
			}),
		}),
	});
	return { openai: () => model };
});

import { POST } from "@/lib/ai/chat-handler";

function chatRequest(body: unknown): Request {
	return new Request("http://localhost/api/ai/chat", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe.sequential("AI chat streaming", () => {
	it("streams a personal chat response through the AI SDK protocol", async () => {
		state.getSession.mockResolvedValue({ user: { id: "user-1" } });
		const response = await POST(
			chatRequest({
				messages: [{ role: "user", parts: [{ type: "text", text: "Hi" }] }],
			}),
		);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toContain("text/event-stream");
		expect(await response.text()).toContain("Hello from mock");
	});

	it("rejects unauthenticated requests before calling the model", async () => {
		state.getSession.mockResolvedValue(null);
		const response = await POST(chatRequest({ messages: [] }));

		expect(response.status).toBe(401);
	});
});
