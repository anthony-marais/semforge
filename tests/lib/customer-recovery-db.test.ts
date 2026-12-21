import { beforeEach, describe, expect, it, vi } from "vitest";

import { getOrCreateStripeCustomer } from "@/lib/billing/customer";
import { prisma } from "@/lib/db";

const stripe = vi.hoisted(() => ({
	create: vi.fn(),
	retrieve: vi.fn(),
	del: vi.fn(),
}));

vi.mock("@/lib/billing/stripe", () => ({
	getStripe: () => ({ customers: stripe }),
}));

describe.sequential("Stripe customer recovery in PostgreSQL", () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it("replaces a deleted customer in the organization row", async () => {
		const organization = await prisma.organization.create({
			data: { name: "Deleted Stripe customer", stripeCustomerId: "cus_old" },
		});
		stripe.retrieve.mockResolvedValue({ id: "cus_old", deleted: true });
		stripe.create.mockResolvedValue({ id: "cus_new" });

		await expect(
			getOrCreateStripeCustomer({
				organizationId: organization.id,
				organizationName: organization.name,
			}),
		).resolves.toMatchObject({ id: "cus_new" });
		expect(
			await prisma.organization.findUniqueOrThrow({
				where: { id: organization.id },
				select: { stripeCustomerId: true },
			}),
		).toEqual({ stripeCustomerId: "cus_new" });
	});

	it("keeps a shared idempotent customer across concurrent requests", async () => {
		const organization = await prisma.organization.create({
			data: { name: "Concurrent Stripe customer" },
		});
		let createCount = 0;
		let releaseCreates!: () => void;
		const bothCreating = new Promise<void>((resolve) => {
			releaseCreates = resolve;
		});
		stripe.create.mockImplementation(async () => {
			createCount++;
			if (createCount === 2) releaseCreates();
			await bothCreating;
			return { id: "cus_shared" };
		});
		stripe.retrieve.mockResolvedValue({ id: "cus_shared" });
		const params = {
			organizationId: organization.id,
			organizationName: organization.name,
		};

		const customers = await Promise.all([
			getOrCreateStripeCustomer(params),
			getOrCreateStripeCustomer(params),
		]);
		expect(customers.map((customer) => customer.id)).toEqual([
			"cus_shared",
			"cus_shared",
		]);
		expect(stripe.del).not.toHaveBeenCalled();
		expect(
			await prisma.organization.findUniqueOrThrow({
				where: { id: organization.id },
				select: { stripeCustomerId: true },
			}),
		).toEqual({ stripeCustomerId: "cus_shared" });
	});
});
