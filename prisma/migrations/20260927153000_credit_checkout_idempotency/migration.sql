-- Keep each Stripe credit purchase and its bonus idempotent even when Stripe
-- sends different Event objects for the same Checkout Session.
CREATE UNIQUE INDEX "credit_transaction_checkout_unique"
ON "credit_transaction"("reference_type", "reference_id")
WHERE "reference_type" = 'checkout_session';

CREATE UNIQUE INDEX "credit_transaction_bonus_unique"
ON "credit_transaction"("reference_type", "reference_id")
WHERE "reference_type" = 'checkout_session_bonus';
