import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	getPrice: vi.fn(),
	getCustomer: vi.fn(),
	list: vi.fn(),
	create: vi.fn(),
	retrieve: vi.fn(),
	update: vi.fn(),
}));

vi.mock("@/lib/billing/plans", () => ({
	getPriceByStripePriceId: mocks.getPrice,
}));

vi.mock("@/lib/billing/customer", () => ({
	getOrCreateStripeCustomer: mocks.getCustomer,
}));

vi.mock("@/lib/billing/stripe", () => ({
	getStripe: () => ({
		subscriptions: {
			list: mocks.list,
			create: mocks.create,
			retrieve: mocks.retrieve,
			update: mocks.update,
		},
	}),
}));

import {
	AdminSubscriptionAccessError,
	extendOrganizationTrial,
	grantOrganizationTrial,
	reactivateOrganizationSubscription,
} from "@/lib/billing/admin-subscription-access";

const grantParams = {
	organizationId: "org_qa",
	organizationName: "QA Organization",
	memberCount: 3,
	stripePriceId: "price_qa",
	trialDays: 14,
	requestId: "request_qa",
};

describe.sequential("admin Stripe subscription access", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		mocks.getPrice.mockReturnValue({
			price: { type: "recurring", seatBased: true },
		});
		mocks.getCustomer.mockResolvedValue({ id: "cus_qa" });
		mocks.list.mockResolvedValue({ data: [] });
	});

	it("grants a seat-aware trial with a request-scoped idempotency key", async () => {
		const created = { id: "sub_qa", trial_end: 1_800_000_000 };
		mocks.create.mockResolvedValue(created);

		await expect(grantOrganizationTrial(grantParams)).resolves.toBe(created);
		expect(mocks.list).toHaveBeenCalledWith({
			customer: "cus_qa",
			status: "all",
			limit: 100,
		});
		expect(mocks.create).toHaveBeenCalledWith(
			expect.objectContaining({
				customer: "cus_qa",
				items: [{ price: "price_qa", quantity: 3 }],
				trial_period_days: 14,
			}),
			{ idempotencyKey: "admin-trial-grant-org_qa-request_qa" },
		);
	});

	it("does not grant a second current subscription", async () => {
		mocks.list.mockResolvedValue({ data: [{ status: "trialing" }] });

		await expect(grantOrganizationTrial(grantParams)).rejects.toThrow(
			AdminSubscriptionAccessError,
		);
		expect(mocks.create).not.toHaveBeenCalled();
	});

	it("rejects a non-recurring grant before creating a customer", async () => {
		mocks.getPrice.mockReturnValue({ price: { type: "one_time" } });

		await expect(grantOrganizationTrial(grantParams)).rejects.toThrow(
			"Select a configured recurring subscription price.",
		);
		expect(mocks.getCustomer).not.toHaveBeenCalled();
	});

	it("extends only this customer's active trial", async () => {
		mocks.retrieve.mockResolvedValue({
			customer: "cus_qa",
			status: "trialing",
			trial_end: 1_789_056_000,
		});
		mocks.update.mockResolvedValue({ id: "sub_qa" });

		await extendOrganizationTrial({
			subscriptionId: "sub_qa",
			stripeCustomerId: "cus_qa",
			additionalDays: 7,
			requestId: "request_qa",
			now: new Date("2026-09-01T00:00:00.000Z"),
		});
		expect(mocks.update).toHaveBeenCalledWith(
			"sub_qa",
			expect.objectContaining({ proration_behavior: "none" }),
			{ idempotencyKey: "admin-trial-extend-sub_qa-request_qa" },
		);
	});

	it("rejects another customer's trial", async () => {
		mocks.retrieve.mockResolvedValue({ customer: "cus_other" });

		await expect(
			extendOrganizationTrial({
				subscriptionId: "sub_qa",
				stripeCustomerId: "cus_qa",
				additionalDays: 7,
				requestId: "request_qa",
			}),
		).rejects.toThrow("The subscription does not belong to this organization.");
		expect(mocks.update).not.toHaveBeenCalled();
	});

	it("reactivates only a current subscription scheduled for cancellation", async () => {
		mocks.retrieve.mockResolvedValue({
			customer: "cus_qa",
			status: "active",
			cancel_at_period_end: true,
		});
		mocks.update.mockResolvedValue({ id: "sub_qa" });

		await reactivateOrganizationSubscription({
			subscriptionId: "sub_qa",
			stripeCustomerId: "cus_qa",
			requestId: "request_qa",
		});
		expect(mocks.update).toHaveBeenCalledWith(
			"sub_qa",
			{ cancel_at_period_end: false },
			{ idempotencyKey: "admin-subscription-reactivate-sub_qa-request_qa" },
		);

		mocks.update.mockClear();
		mocks.retrieve.mockResolvedValue({
			customer: "cus_qa",
			status: "canceled",
			cancel_at_period_end: true,
		});
		await expect(
			reactivateOrganizationSubscription({
				subscriptionId: "sub_qa",
				stripeCustomerId: "cus_qa",
				requestId: "request_qa",
			}),
		).rejects.toThrow(
			"Only a current subscription scheduled for cancellation can be reactivated.",
		);
		expect(mocks.update).not.toHaveBeenCalled();
	});
});
