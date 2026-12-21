import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	findUnique: vi.fn(),
	updateMany: vi.fn(),
	create: vi.fn(),
	retrieve: vi.fn(),
	del: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
	prisma: {
		organization: {
			findUnique: mocks.findUnique,
			updateMany: mocks.updateMany,
		},
	},
}));

vi.mock("@/lib/billing/stripe", () => ({
	getStripe: () => ({
		customers: {
			create: mocks.create,
			retrieve: mocks.retrieve,
			del: mocks.del,
		},
	}),
}));

import { getOrCreateStripeCustomer } from "@/lib/billing/customer";

const params = {
	organizationId: "org_123",
	organizationName: "QA Organization",
	email: "owner@example.com",
};

describe.sequential("Stripe customer recovery", () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it("replaces a deleted customer with a distinct idempotency key", async () => {
		mocks.findUnique.mockResolvedValue({ stripeCustomerId: "cus_deleted" });
		mocks.retrieve.mockResolvedValue({ id: "cus_deleted", deleted: true });
		mocks.create.mockResolvedValue({ id: "cus_replacement" });
		mocks.updateMany.mockResolvedValue({ count: 1 });

		await expect(getOrCreateStripeCustomer(params)).resolves.toMatchObject({
			id: "cus_replacement",
		});
		expect(mocks.create).toHaveBeenCalledWith(expect.any(Object), {
			idempotencyKey: "customer-replace-org_123-cus_deleted",
		});
		expect(mocks.updateMany).toHaveBeenCalledWith({
			where: { id: "org_123", stripeCustomerId: "cus_deleted" },
			data: { stripeCustomerId: "cus_replacement" },
		});
	});

	it("does not delete the shared customer when a concurrent request wins", async () => {
		mocks.findUnique
			.mockResolvedValueOnce({ stripeCustomerId: null })
			.mockResolvedValueOnce({ stripeCustomerId: "cus_shared" });
		mocks.create.mockResolvedValue({ id: "cus_shared" });
		mocks.updateMany.mockResolvedValue({ count: 0 });

		await expect(getOrCreateStripeCustomer(params)).resolves.toMatchObject({
			id: "cus_shared",
		});
		expect(mocks.del).not.toHaveBeenCalled();
	});

	it("deletes a losing orphan and returns the winning customer", async () => {
		mocks.findUnique
			.mockResolvedValueOnce({ stripeCustomerId: null })
			.mockResolvedValueOnce({ stripeCustomerId: "cus_winner" });
		mocks.create.mockResolvedValue({ id: "cus_loser" });
		mocks.updateMany.mockResolvedValue({ count: 0 });
		mocks.retrieve.mockResolvedValue({ id: "cus_winner" });

		await expect(getOrCreateStripeCustomer(params)).resolves.toMatchObject({
			id: "cus_winner",
		});
		expect(mocks.del).toHaveBeenCalledExactlyOnceWith("cus_loser");
	});
});
