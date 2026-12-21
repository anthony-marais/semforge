import { randomUUID } from "node:crypto";

import pg from "pg";
import Stripe from "stripe";
import { expect, it, vi } from "vitest";

// Vitest executes modules in its client environment. Use the real test-mode
// process variables for server-only billing configuration in this live test.
vi.mock("@/lib/env", () => ({ env: process.env }));

import {
	extendOrganizationTrial,
	grantOrganizationTrial,
	reactivateOrganizationSubscription,
} from "@/lib/billing/admin-subscription-access";
import { syncOrganizationSubscriptions } from "@/lib/billing/sync";

const { Pool } = pg;

it.skipIf(process.env.RUN_LIVE_STRIPE_ADMIN_QA !== "true")(
	"grants, extends, syncs, and reactivates a real Stripe test-mode trial",
	async () => {
		const key = process.env.STRIPE_SECRET_KEY;
		const priceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_MONTHLY;
		const databaseUrl = process.env.DATABASE_URL;
		if (!key?.startsWith("sk_test_") || !priceId?.startsWith("price_")) {
			throw new Error("Real Stripe admin QA requires a test key and price ID");
		}
		if (
			!databaseUrl ||
			!/(?:^|[_-])(?:test|qa)(?:[_-]|$)/i.test(
				new URL(databaseUrl).pathname.slice(1),
			)
		) {
			throw new Error("Real Stripe admin QA requires a disposable QA database");
		}

		const stripe = new Stripe(key);
		const pool = new Pool({ connectionString: databaseUrl });
		const requestId = randomUUID();
		let organizationId: string | undefined;
		let subscriptionId: string | undefined;
		let customerId: string | undefined;

		try {
			const organization = await pool.query<{ id: string }>(
				"INSERT INTO organization (name, slug) VALUES ($1, $2) RETURNING id",
				["Admin Stripe QA", `admin-stripe-qa-${requestId}`],
			);
			organizationId = organization.rows[0]!.id;

			const granted = await grantOrganizationTrial({
				organizationId,
				organizationName: "Admin Stripe QA",
				memberCount: 0,
				stripePriceId: priceId,
				trialDays: 14,
				requestId,
			});
			subscriptionId = granted.id;
			customerId =
				typeof granted.customer === "string"
					? granted.customer
					: granted.customer.id;
			expect(granted.status).toBe("trialing");
			expect(granted.trial_end).toBeGreaterThan(Date.now() / 1000);

			const firstSync = await syncOrganizationSubscriptions([organizationId]);
			expect(firstSync.successful).toBe(1);
			const local = await pool.query<{ status: string }>(
				"SELECT status FROM subscription WHERE id = $1 AND organization_id = $2",
				[subscriptionId, organizationId],
			);
			expect(local.rows[0]?.status).toBe("trialing");

			const extended = await extendOrganizationTrial({
				subscriptionId,
				stripeCustomerId: customerId,
				additionalDays: 1,
				requestId,
			});
			expect(extended.trial_end).toBeGreaterThan(granted.trial_end!);

			await stripe.subscriptions.update(subscriptionId, {
				cancel_at_period_end: true,
			});
			const reactivated = await reactivateOrganizationSubscription({
				subscriptionId,
				stripeCustomerId: customerId,
				requestId,
			});
			expect(reactivated.cancel_at_period_end).toBe(false);
		} finally {
			if (organizationId && !customerId) {
				const organization = await pool.query<{
					stripe_customer_id: string | null;
				}>("SELECT stripe_customer_id FROM organization WHERE id = $1", [
					organizationId,
				]);
				customerId = organization.rows[0]?.stripe_customer_id ?? undefined;
			}
			if (subscriptionId) {
				await stripe.subscriptions.cancel(subscriptionId);
			}
			if (customerId) {
				await stripe.customers.del(customerId);
			}
			if (organizationId) {
				await pool.query("DELETE FROM organization WHERE id = $1", [
					organizationId,
				]);
			}
			await pool.end();
		}
	},
	90_000,
);
