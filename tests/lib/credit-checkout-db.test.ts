import { CreditTransactionType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

import { addCredits } from "@/lib/billing/credits";
import { syncOrganizationOrders } from "@/lib/billing/sync";
import { prisma } from "@/lib/db";

const sessionList = vi.hoisted(() => vi.fn());

vi.mock("@/lib/billing/stripe", () => ({
	getStripe: () => ({ checkout: { sessions: { list: sessionList } } }),
}));

describe("credit Checkout reconciliation", () => {
	it("adds a missing bonus after the base was already recorded, without double-crediting", async () => {
		const organization = await prisma.organization.create({
			data: { name: "Credit reconciliation", stripeCustomerId: "cus_credit" },
		});
		const sessionId = "cs_partial_credit";
		sessionList.mockResolvedValue({
			data: [
				{
					id: sessionId,
					payment_status: "paid",
					metadata: { type: "credit_purchase", packageId: "credits_basic" },
					amount_total: 3999,
				},
			],
		});
		await addCredits({
			organizationId: organization.id,
			amount: 50_000,
			type: CreditTransactionType.purchase,
			description: "Base credits",
			referenceType: "checkout_session",
			referenceId: sessionId,
		});

		const first = await syncOrganizationOrders([organization.id]);
		expect(first.failed).toBe(0);
		expect(
			await prisma.creditBalance.findUnique({
				where: { organizationId: organization.id },
			}),
		).toMatchObject({
			balance: 55_000,
			lifetimePurchased: 50_000,
			lifetimeGranted: 5_000,
		});
		expect(
			await prisma.creditTransaction.count({
				where: { referenceId: sessionId },
			}),
		).toBe(2);

		const second = await syncOrganizationOrders([organization.id]);
		expect(second.failed).toBe(0);
		expect(
			await prisma.creditTransaction.count({
				where: { referenceId: sessionId },
			}),
		).toBe(2);
	});

	it("does not reconcile an unpaid Checkout, then credits it once after payment succeeds", async () => {
		const organization = await prisma.organization.create({
			data: { name: "Delayed credit payment", stripeCustomerId: "cus_delayed" },
		});
		const session = {
			id: "cs_delayed_credit",
			payment_status: "unpaid",
			metadata: { type: "credit_purchase", packageId: "credits_basic" },
			amount_total: 3999,
		};
		sessionList.mockResolvedValue({ data: [session] });
		expect((await syncOrganizationOrders([organization.id])).failed).toBe(0);
		expect(await prisma.creditTransaction.count()).toBe(0);

		session.payment_status = "paid";
		expect((await syncOrganizationOrders([organization.id])).failed).toBe(0);
		expect(await prisma.creditTransaction.count()).toBe(2);
	});

	it("enforces checkout-session uniqueness for the credit ledger", async () => {
		const organization = await prisma.organization.create({
			data: { name: "Credit uniqueness" },
		});
		const credit = {
			organizationId: organization.id,
			amount: 100,
			type: CreditTransactionType.purchase,
			description: "Purchase",
			referenceType: "checkout_session",
			referenceId: "cs_unique_credit",
		};
		await addCredits(credit);
		await expect(addCredits(credit)).rejects.toThrow();
		expect(
			await prisma.creditBalance.findUnique({
				where: { organizationId: organization.id },
			}),
		).toMatchObject({ balance: 100, lifetimePurchased: 100 });
	});
});
