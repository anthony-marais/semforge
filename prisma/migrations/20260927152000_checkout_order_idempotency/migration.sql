-- Each Stripe Checkout Session may produce only one order, including on
-- webhook retries and duplicate event deliveries.
DROP INDEX "order_checkout_session_id_idx";
CREATE UNIQUE INDEX "order_checkout_session_id_idx" ON "order"("stripe_checkout_session_id");
