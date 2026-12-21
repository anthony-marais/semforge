import "@tanstack/react-start/server-only";
import type Stripe from "stripe";

import { prisma } from "@/lib/db";

import { getStripe } from "./stripe";

/**
 * Create or retrieve a Stripe customer for an organization.
 * If the organization already has a stripeCustomerId, return that customer.
 * Otherwise, create a new customer and save the ID to the organization.
 *
 * Uses a conditional update so concurrent requests cannot replace the
 * customer selected by another request.
 */
export async function getOrCreateStripeCustomer(params: {
	organizationId: string;
	organizationName: string;
	email?: string;
}): Promise<Stripe.Customer> {
	const { organizationId, organizationName, email } = params;
	const stripe = getStripe();

	// First, check if org already has a Stripe customer
	const organization = await prisma.organization.findUnique({
		where: { id: organizationId },
		select: { stripeCustomerId: true },
	});

	if (organization?.stripeCustomerId) {
		// Retrieve existing customer
		const customer = await stripe.customers.retrieve(
			organization.stripeCustomerId,
		);

		// If customer was deleted, create a new one
		if ((customer as Stripe.DeletedCustomer).deleted) {
			return createAndSaveCustomerAtomically(
				{
					organizationId,
					organizationName,
					email,
				},
				organization.stripeCustomerId,
			);
		}

		return customer as Stripe.Customer;
	}

	// Create new customer atomically
	return createAndSaveCustomerAtomically(
		{
			organizationId,
			organizationName,
			email,
		},
		null,
	);
}

/**
 * Create a new Stripe customer and save the ID to the organization atomically.
 * Updates only when the stored customer ID still matches the value observed
 * before creating the replacement. A competing request may win first.
 */
async function createAndSaveCustomerAtomically(
	params: {
		organizationId: string;
		organizationName: string;
		email?: string;
	},
	expectedCustomerId: string | null,
): Promise<Stripe.Customer> {
	const { organizationId, organizationName, email } = params;
	const stripe = getStripe();

	// Create customer in Stripe first with idempotency key to prevent duplicates
	// A replacement needs a distinct key from the original customer creation.
	// Concurrent attempts to replace the same deleted customer share one key.
	const customer = await stripe.customers.create(
		{
			name: organizationName,
			email,
			metadata: {
				organizationId,
			},
		},
		{
			idempotencyKey: expectedCustomerId
				? `customer-replace-${organizationId}-${expectedCustomerId}`
				: `customer-create-${organizationId}`,
		},
	);

	// Compare against the ID we observed: either the original null value or the
	// deleted customer ID. Never overwrite a customer chosen by another request.
	const updated = await prisma.organization.updateMany({
		where: { id: organizationId, stripeCustomerId: expectedCustomerId },
		data: { stripeCustomerId: customer.id },
	});

	// If we didn't update (another request won the race), fetch the existing customer
	if (updated.count === 0) {
		// Another concurrent request already set a customer ID
		const org = await prisma.organization.findUnique({
			where: { id: organizationId },
			select: { stripeCustomerId: true },
		});

		if (org?.stripeCustomerId) {
			// The same idempotency key can return the winner to both requests.
			// Deleting it here would break the organization we just repaired.
			if (org.stripeCustomerId === customer.id) {
				return customer;
			}

			await stripe.customers.del(customer.id);

			// Return the customer that won the race
			const existingCustomer = await stripe.customers.retrieve(
				org.stripeCustomerId,
			);
			if ((existingCustomer as Stripe.DeletedCustomer).deleted) {
				throw new Error(
					"Stripe customer changed during checkout; please retry",
				);
			}
			return existingCustomer as Stripe.Customer;
		}

		await stripe.customers.del(customer.id);
		throw new Error("Organization no longer exists");
	}

	return customer;
}

/**
 * Get Stripe customer by organization ID
 */
export async function getStripeCustomerByOrganizationId(
	organizationId: string,
): Promise<Stripe.Customer | null> {
	const organization = await prisma.organization.findUnique({
		where: { id: organizationId },
		select: { stripeCustomerId: true },
	});

	if (!organization?.stripeCustomerId) {
		return null;
	}

	const stripe = getStripe();
	const customer = await stripe.customers.retrieve(
		organization.stripeCustomerId,
	);

	if ((customer as Stripe.DeletedCustomer).deleted) {
		return null;
	}

	return customer as Stripe.Customer;
}

/**
 * Update Stripe customer details
 */
export async function updateStripeCustomer(
	customerId: string,
	data: Stripe.CustomerUpdateParams,
): Promise<Stripe.Customer> {
	const stripe = getStripe();
	return stripe.customers.update(customerId, data);
}

/**
 * Get organization by Stripe customer ID
 */
export async function getOrganizationByStripeCustomerId(
	stripeCustomerId: string,
): Promise<{ id: string; name: string; slug: string | null } | null> {
	const organization = await prisma.organization.findFirst({
		where: { stripeCustomerId },
		select: { id: true, name: true, slug: true },
	});

	return organization ?? null;
}
