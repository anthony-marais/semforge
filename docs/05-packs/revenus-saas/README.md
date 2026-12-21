# SaaS Revenue Pack

Two published versions: `1.0.0` (live recipe reference) and `1.1.0` (draft until signed).

## 1.0.0

- Inputs: `subscription_month` (`table` and `stripe`), `account`, `plan`
- Six signed parameters
- Hand-written dbt SQL
- Metrics `mrr`, `arr`, `paying_accounts`
- Report `signed_mrr`
- Fixtures and evaluation questions

## 1.1.0

- Extra input `crm_company` (HubSpot or table)
- Movement metrics, `nrr`, `grr`
- Opens as a draft. The live recipe stays 1.0.0 until signed.
- Movements and NRR appear in live reads only after signature.

## Reference rule

Sum, on the last day of the month, of active subscriptions: seats × monthly price × (1 − discount); an annual plan counts `annual_billed_months / 12`; trial or pause excluded by default; USD × 0.92. Round once to the cent on the month total.

Recipe definition: divide_by_12, deduct_while_active, exclude_until_paid, paused exclude, unpaid include_until_cancel, USD 0.92, `annual_billed_months = 10`.

CFO choices: full_in_billing_month, ignore discount, include trial, include paused, USD 1. Column `billing_month` (1–12, creation month) added to the generator without touching the reference oracle.

Landmarks: €1,939.00 Nov 2024; **€16,536.41** March 2025; **€57,448.41** March 2026; €63,696.59 Oct 2026.
