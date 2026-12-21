import { OrderStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { upsertCheckoutOrderWithItems } from "@/lib/billing/queries";
import { prisma } from "@/lib/db";

describe("one-time Checkout order reconciliation", () => {
	it("keeps one order and one item when a session is delivered twice", async () => {
		const organization = await prisma.organization.create({
			data: { name: "Checkout test organization" },
		});
		const order = {
			organizationId: organization.id,
			stripeCustomerId: "cus_test",
			stripePaymentIntentId: "pi_test",
			stripeCheckoutSessionId: "cs_test_replayed",
			totalAmount: 2500,
			currency: "usd",
			status: OrderStatus.completed,
		};
		const item = {
			stripePriceId: "price_test",
			quantity: 1,
			unitAmount: 2500,
			totalAmount: 2500,
		};

		const first = await upsertCheckoutOrderWithItems(order, [item]);
		const second = await upsertCheckoutOrderWithItems(order, [item]);

		expect(second.id).toBe(first.id);
		expect(
			await prisma.order.count({
				where: { stripeCheckoutSessionId: order.stripeCheckoutSessionId },
			}),
		).toBe(1);
		expect(await prisma.orderItem.count({ where: { orderId: first.id } })).toBe(
			1,
		);
	});

	it("rolls back the order header when item creation fails", async () => {
		const organization = await prisma.organization.create({
			data: { name: "Checkout rollback organization" },
		});
		const order = {
			organizationId: organization.id,
			stripeCustomerId: "cus_rollback",
			stripeCheckoutSessionId: "cs_test_rollback",
			totalAmount: 2500,
			currency: "usd",
			status: OrderStatus.completed,
		};
		const validItem = {
			stripePriceId: "price_test",
			quantity: 1,
			unitAmount: 2500,
			totalAmount: 2500,
		};

		await expect(
			upsertCheckoutOrderWithItems(order, [
				{ ...validItem, stripePriceId: null } as unknown as typeof validItem,
			]),
		).rejects.toThrow();
		expect(
			await prisma.order.count({
				where: { stripeCheckoutSessionId: order.stripeCheckoutSessionId },
			}),
		).toBe(0);

		await upsertCheckoutOrderWithItems(order, [validItem]);
		expect(
			await prisma.order.count({
				where: { stripeCheckoutSessionId: order.stripeCheckoutSessionId },
			}),
		).toBe(1);
	});
});
