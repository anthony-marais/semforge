import { Prisma } from "@prisma/client";
import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const secret = "whsec_local_webhook_test";
const billing = vi.hoisted(() => ({
	claimBillingEvent: vi.fn(),
	getStripe: vi.fn(),
	getWebhookSecret: vi.fn(),
	getOrganizationByStripeCustomerId: vi.fn(),
	markBillingEventError: vi.fn(),
	markBillingEventProcessed: vi.fn(),
	upsertBillingEvent: vi.fn(),
}));
const credits = vi.hoisted(() => ({
	addCredits: vi.fn(),
	hasCreditTransactionReference: vi.fn(),
	reverseCredits: vi.fn(),
}));
const notifications = vi.hoisted(() => ({
	sendDisputeNotification: vi.fn(),
	sendPaymentFailedNotification: vi.fn(),
	sendSubscriptionCanceledNotification: vi.fn(),
	sendTrialEndingSoonNotification: vi.fn(),
}));

vi.mock("@/lib/billing", () => billing);
vi.mock("@/lib/billing/credits", () => credits);
vi.mock("@/lib/billing/notifications", () => notifications);
vi.mock("@/lib/billing/plans", () => ({ getPlanByStripePriceId: vi.fn() }));
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/logger/factory", () => ({
	LoggerFactory: {
		getLogger: () => ({
			debug: vi.fn(),
			error: vi.fn(),
			info: vi.fn(),
			warn: vi.fn(),
		}),
	},
}));

import { POST } from "@/lib/billing/webhook-handler";

function signedRequest(
	signature?: string,
	event: Record<string, unknown> = {
		id: "evt_test_webhook",
		type: "ping",
		data: { object: { id: "obj_test" } },
	},
): Request {
	const body = JSON.stringify(event);
	const stripe = new Stripe("sk_test_local_webhook_test");
	return new Request("http://localhost/api/webhooks/stripe", {
		method: "POST",
		headers: {
			"stripe-signature":
				signature ??
				stripe.webhooks.generateTestHeaderString({ payload: body, secret }),
		},
		body,
	});
}

describe.sequential("Stripe webhook handler", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		billing.getStripe.mockReset();
		billing.getWebhookSecret.mockReset();
		billing.getStripe.mockReturnValue(new Stripe("sk_test_local_webhook_test"));
		billing.getWebhookSecret.mockReturnValue(secret);
		billing.getOrganizationByStripeCustomerId.mockReset();
		billing.getOrganizationByStripeCustomerId.mockResolvedValue({
			id: "org_123",
		});
		credits.addCredits.mockReset();
		credits.addCredits.mockResolvedValue(undefined);
		credits.hasCreditTransactionReference.mockResolvedValue(true);
		billing.claimBillingEvent.mockResolvedValue({
			status: "claimed",
			eventId: "billing_event_test",
		});
		billing.markBillingEventProcessed.mockResolvedValue(undefined);
		billing.upsertBillingEvent.mockResolvedValue(undefined);
	});

	it("verifies a signed event and records successful processing", async () => {
		const response = await POST(signedRequest());

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			received: true,
			status: "processed",
		});
		expect(billing.claimBillingEvent).toHaveBeenCalledWith(
			expect.objectContaining({
				stripeEventId: "evt_test_webhook",
				eventType: "ping",
			}),
		);
		expect(billing.markBillingEventProcessed).toHaveBeenCalledWith(
			"billing_event_test",
		);
	});

	it("does not claim an event with an invalid signature", async () => {
		const response = await POST(signedRequest("t=123,v1=invalid"));

		expect(response.status).toBe(400);
		expect(billing.claimBillingEvent).not.toHaveBeenCalled();
	});

	it.each([
		"checkout.session.completed",
		"checkout.session.async_payment_succeeded",
		"checkout.session.async_payment_failed",
		"customer.subscription.created",
		"customer.subscription.updated",
		"invoice.paid",
	])("ignores another application's customer in %s", async (type) => {
		billing.getOrganizationByStripeCustomerId.mockResolvedValue(null);
		const response = await POST(
			signedRequest(undefined, {
				id: "evt_foreign_application",
				type,
				data: {
					object: {
						id: "obj_foreign",
						customer: "cus_foreign",
						mode: "payment",
						payment_status: "paid",
						metadata: {
							organizationId: "org_123",
							type: "credit_purchase",
							packageId: "credits_basic",
						},
					},
				},
			}),
		);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			received: true,
			status: "ignored",
		});
		expect(credits.addCredits).not.toHaveBeenCalled();
		expect(billing.upsertBillingEvent).not.toHaveBeenCalled();
		expect(billing.markBillingEventError).not.toHaveBeenCalled();
		expect(billing.markBillingEventProcessed).toHaveBeenCalledWith(
			"billing_event_test",
		);
	});

	it.each([
		{ id: "obj_foreign", customer: { id: "cus_foreign" } },
		{ id: "cus_foreign" },
	])("ignores foreign expanded and deleted customers", async (object) => {
		billing.getOrganizationByStripeCustomerId.mockResolvedValue(null);
		const response = await POST(
			signedRequest(undefined, {
				id: "evt_foreign_customer",
				type:
					"customer" in object
						? "checkout.session.completed"
						: "customer.deleted",
				data: { object },
			}),
		);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			received: true,
			status: "ignored",
		});
		expect(billing.getOrganizationByStripeCustomerId).toHaveBeenCalledWith(
			"cus_foreign",
		);
	});

	it("keeps a missing Stripe client retryable", async () => {
		billing.getStripe.mockImplementationOnce(() => {
			throw new Error("Missing STRIPE_SECRET_KEY");
		});
		const response = await POST(signedRequest());

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({
			error: "Stripe webhook is not configured",
		});
		expect(billing.claimBillingEvent).not.toHaveBeenCalled();
	});

	it("keeps a missing webhook secret retryable", async () => {
		billing.getWebhookSecret.mockImplementationOnce(() => {
			throw new Error("Missing STRIPE_WEBHOOK_SECRET");
		});
		const response = await POST(signedRequest());

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({
			error: "Stripe webhook is not configured",
		});
		expect(billing.claimBillingEvent).not.toHaveBeenCalled();
	});

	it("acknowledges a previously processed event without running it again", async () => {
		billing.claimBillingEvent.mockResolvedValue({
			status: "already_processed",
		});
		const response = await POST(signedRequest());

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			received: true,
			status: "already_processed",
		});
		expect(billing.upsertBillingEvent).not.toHaveBeenCalled();
		expect(billing.markBillingEventProcessed).not.toHaveBeenCalled();
	});

	it("keeps an unexpected processing failure retryable", async () => {
		billing.getOrganizationByStripeCustomerId.mockRejectedValueOnce(
			new Error("unexpected persistence failure"),
		);
		billing.markBillingEventError.mockResolvedValue(undefined);

		const response = await POST(
			signedRequest(undefined, {
				id: "evt_test_webhook",
				type: "checkout.session.completed",
				data: { object: { id: "cs_test", customer: "cus_test" } },
			}),
		);

		expect(response.status).toBe(500);
		expect(await response.json()).toMatchObject({
			received: false,
			status: "error",
		});
		expect(billing.markBillingEventError).toHaveBeenCalledWith(
			"billing_event_test",
			"unexpected persistence failure",
			true,
		);
		expect(billing.markBillingEventProcessed).not.toHaveBeenCalled();
	});

	it("completes bonus credits after base credits were already recorded", async () => {
		billing.getOrganizationByStripeCustomerId.mockResolvedValue({
			id: "org_123",
		});
		credits.addCredits
			.mockRejectedValueOnce(
				new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
					code: "P2002",
					clientVersion: "7.10.0",
				}),
			)
			.mockResolvedValueOnce(undefined);

		const response = await POST(
			signedRequest(undefined, {
				id: "evt_credit_retry",
				type: "checkout.session.completed",
				data: {
					object: {
						id: "cs_credit_retry",
						customer: "cus_123",
						mode: "payment",
						payment_status: "paid",
						metadata: {
							type: "credit_purchase",
							packageId: "credits_basic",
						},
					},
				},
			}),
		);

		expect(response.status).toBe(200);
		expect(credits.addCredits).toHaveBeenCalledTimes(2);
		expect(credits.addCredits.mock.calls[1]?.[0]).toMatchObject({
			referenceType: "checkout_session_bonus",
			referenceId: "cs_credit_retry",
		});
	});

	it("does not fulfill a completed Checkout until the payment is paid", async () => {
		const response = await POST(
			signedRequest(undefined, {
				id: "evt_credit_pending",
				type: "checkout.session.completed",
				data: {
					object: {
						id: "cs_pending",
						customer: "cus_123",
						mode: "payment",
						payment_status: "unpaid",
						metadata: {
							type: "credit_purchase",
							packageId: "credits_basic",
						},
					},
				},
			}),
		);

		expect(response.status).toBe(200);
		expect(credits.addCredits).not.toHaveBeenCalled();
		expect(billing.getOrganizationByStripeCustomerId).toHaveBeenCalledWith(
			"cus_123",
		);
	});

	it("does not mistake an unrelated unique violation for a recorded purchase", async () => {
		billing.getOrganizationByStripeCustomerId.mockResolvedValue({
			id: "org_123",
		});
		credits.hasCreditTransactionReference.mockResolvedValue(false);
		credits.addCredits.mockRejectedValueOnce(
			new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
				code: "P2002",
				clientVersion: "7.10.0",
			}),
		);
		billing.markBillingEventError.mockResolvedValue(undefined);

		const response = await POST(
			signedRequest(undefined, {
				id: "evt_credit_unrelated_unique",
				type: "checkout.session.completed",
				data: {
					object: {
						id: "cs_unique_elsewhere",
						customer: "cus_123",
						mode: "payment",
						payment_status: "paid",
						metadata: {
							type: "credit_purchase",
							packageId: "credits_basic",
						},
					},
				},
			}),
		);

		expect(response.status).toBe(500);
		expect(credits.addCredits).toHaveBeenCalledTimes(1);
		expect(billing.markBillingEventError).toHaveBeenCalledWith(
			"billing_event_test",
			expect.any(String),
			true,
		);
	});

	it("fulfills a delayed payment when Stripe sends async_payment_succeeded", async () => {
		billing.getOrganizationByStripeCustomerId.mockResolvedValue({
			id: "org_123",
		});
		const response = await POST(
			signedRequest(undefined, {
				id: "evt_credit_paid",
				type: "checkout.session.async_payment_succeeded",
				data: {
					object: {
						id: "cs_pending",
						customer: "cus_123",
						mode: "payment",
						payment_status: "paid",
						metadata: {
							type: "credit_purchase",
							packageId: "credits_basic",
						},
					},
				},
			}),
		);

		expect(response.status).toBe(200);
		expect(credits.addCredits).toHaveBeenCalledTimes(2);
	});

	it("notifies organization admins when a delayed credit payment fails", async () => {
		billing.getOrganizationByStripeCustomerId.mockResolvedValue({
			id: "org_123",
		});
		const response = await POST(
			signedRequest(undefined, {
				id: "evt_credit_failed",
				type: "checkout.session.async_payment_failed",
				data: {
					object: {
						id: "cs_credit_failed",
						customer: "cus_123",
						mode: "payment",
						payment_status: "unpaid",
						amount_total: 3999,
						currency: "usd",
						metadata: { type: "credit_purchase" },
					},
				},
			}),
		);

		expect(response.status).toBe(200);
		expect(credits.addCredits).not.toHaveBeenCalled();
		expect(notifications.sendPaymentFailedNotification).toHaveBeenCalledWith({
			organizationId: "org_123",
			amount: 3999,
			currency: "usd",
			settingsTab: "credits",
		});
	});
});
