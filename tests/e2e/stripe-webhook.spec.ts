import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import pg from "pg";
import Stripe from "stripe";

test("signed delayed-payment webhooks fulfill credits once, after payment succeeds", async ({
	request,
}) => {
	const webhookSecret = process.env.E2E_STRIPE_WEBHOOK_SECRET;
	const databaseUrl = process.env.DATABASE_URL;
	const databaseName = databaseUrl
		? new URL(databaseUrl).pathname.slice(1)
		: "";
	if (
		!webhookSecret ||
		!process.env.STRIPE_SECRET_KEY ||
		!databaseUrl ||
		!/(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(databaseName)
	) {
		test.skip(
			true,
			"Requires a disposable test database, Stripe test key, and E2E webhook secret",
		);
		return;
	}

	const pool = new pg.Pool({ connectionString: databaseUrl });
	const stripe = new Stripe("sk_test_local_webhook_qa");
	const suffix = randomUUID();
	const customerId = `cus_e2e_${suffix}`;
	const sessionId = `cs_e2e_${suffix}`;

	try {
		const organization = await pool.query<{ id: string }>(
			`INSERT INTO organization (name, slug, stripe_customer_id)
			 VALUES ($1, $2, $3) RETURNING id`,
			["Webhook E2E", `webhook-e2e-${suffix}`, customerId],
		);
		const organizationId = organization.rows[0]!.id;

		async function deliver(
			paymentStatus: "unpaid" | "paid",
			eventType: string,
		) {
			const payload = JSON.stringify({
				id: `evt_e2e_${randomUUID()}`,
				object: "event",
				type: eventType,
				data: {
					object: {
						id: sessionId,
						customer: customerId,
						mode: "payment",
						payment_status: paymentStatus,
						amount_total: 3999,
						metadata: {
							type: "credit_purchase",
							packageId: "credits_basic",
							organizationId,
						},
					},
				},
			});
			const signature = stripe.webhooks.generateTestHeaderString({
				payload,
				secret: webhookSecret,
			});
			return request.post("/api/webhooks/stripe", {
				data: payload,
				headers: {
					"content-type": "application/json",
					"stripe-signature": signature,
				},
			});
		}

		const pending = await deliver("unpaid", "checkout.session.completed");
		expect(pending.status(), await pending.text()).toBe(200);
		const beforePayment = await pool.query(
			"SELECT id FROM credit_transaction WHERE organization_id = $1",
			[organizationId],
		);
		expect(beforePayment.rows).toHaveLength(0);

		const paid = await deliver(
			"paid",
			"checkout.session.async_payment_succeeded",
		);
		expect(paid.status(), await paid.text()).toBe(200);
		const duplicate = await deliver(
			"paid",
			"checkout.session.async_payment_succeeded",
		);
		expect(duplicate.status(), await duplicate.text()).toBe(200);
		const transactions = await pool.query(
			"SELECT amount FROM credit_transaction WHERE organization_id = $1 ORDER BY amount",
			[organizationId],
		);
		expect(transactions.rows.map((row) => row.amount)).toEqual([5000, 50000]);
		const balance = await pool.query(
			"SELECT balance, lifetime_purchased, lifetime_granted FROM credit_balance WHERE organization_id = $1",
			[organizationId],
		);
		expect(balance.rows[0]).toMatchObject({
			balance: 55000,
			lifetime_purchased: 50000,
			lifetime_granted: 5000,
		});
	} finally {
		await pool.end();
	}
});
