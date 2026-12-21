import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	createSession: vi.fn(),
}));

vi.mock("@/lib/billing/stripe", () => ({
	getStripe: () => ({
		checkout: { sessions: { create: mocks.createSession } },
	}),
}));

vi.mock("@/lib/billing/plans", () => ({
	getPriceByStripePriceId: () => ({
		plan: { id: "pro", name: "Pro" },
		price: { id: "pro-monthly", type: "recurring" },
	}),
}));

import { createCheckoutSession } from "@/lib/billing/checkout";

describe("checkout session creation", () => {
	beforeEach(() => {
		mocks.createSession.mockReset();
		mocks.createSession.mockResolvedValue({
			id: "cs_test_session",
			url: "https://checkout.stripe.com/session",
		});
	});

	it("creates a fresh Stripe session for each intentional purchase", async () => {
		const params = {
			organizationId: "org_123",
			stripePriceId: "price_123",
			stripeCustomerId: "cus_123",
			successUrl: "https://example.com/return",
			cancelUrl: "https://example.com/cancel",
		};

		await createCheckoutSession(params);
		await createCheckoutSession(params);

		expect(mocks.createSession).toHaveBeenCalledTimes(2);
		const firstKey = mocks.createSession.mock.calls[0]?.[1]?.idempotencyKey;
		const secondKey = mocks.createSession.mock.calls[1]?.[1]?.idempotencyKey;
		expect(firstKey).toMatch(/^checkout-org_123-[0-9a-f-]{36}$/);
		expect(secondKey).toMatch(/^checkout-org_123-[0-9a-f-]{36}$/);
		expect(secondKey).not.toBe(firstKey);
	});
});
