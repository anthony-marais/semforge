# Calcul du MRR

La règle vit dans `models/intermediate/int_mrr_rated.sql`. Elle remplace `data-plane/src/data_plane/revenue/mrr.py` (`rate_mrr_eur`) et produit, avec les paramètres par défaut et la liaison de la recette, exactement l'oracle `expected_mrr.json`.

## La règle de référence (oracle)

> Sum, at the last day of the month, of the subscriptions active that day: seats × monthly seat price × (1 − discount); an annual plan counts its yearly price / 12; a trial or a paused subscription counts 0; USD converted at 0.92 EUR. In EUR.

## Pas à pas, pour une ligne compte × mois

| Étape                     | Calcul                                                                                                                                                                 | Paramètre                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1. Statut                 | `inactive` si non actif ; sinon `trial` si en essai et essais exclus ; `paused` si en pause et pauses exclues ; `unpaid` si impayé et impayés exclus ; sinon `counted` | `trial`, `paused`, `unpaid` |
| 2. Prix mensuel catalogue | `seats × unit_price_cents` (entier, unités mineures)                                                                                                                   | —                           |
| 3. Annuel                 | Mensuel : inchangé. Annuel, `divide_by_12` : `× annual_billed_months / 12`. Annuel, `full_in_billing_month` : `× annual_billed_months` le mois d'ancrage, 0 les autres | `annual_normalization`      |
| 4. Remise                 | `× (1 − discount_rate)` si `deduct_while_active`, inchangé si `ignore`                                                                                                 | `discount`                  |
| 5. Devise                 | Taux du paramètre pour la devise de la ligne ; EUR vaut 1                                                                                                              | `currency_conversion`       |
| 6. Euros                  | `/ 100`, en `DECIMAL(20,8)`, sans arrondi                                                                                                                              | —                           |
| 7. Exclusions             | `mrr_eur = 0` si le statut n'est pas `counted` ; `list_mrr_eur` garde la valeur avant exclusion                                                                        | —                           |

Le MRR d'un mois est la somme des `mrr_eur` des comptes, arrondie **une fois** au centime par le moteur sémantique, sur la valeur rendue. Un compte est payant si `mrr_eur > 0`.

```sql
-- int_mrr_rated.sql (extrait)
select
  s.account_id,
  s.month,
  s.currency,
  case
    when not s.is_active then 'inactive'
    when s.is_trial  and {{ param('trial') }}  = 'exclude_until_paid' then 'trial'
    when s.is_paused and {{ param('paused') }} = 'exclude' then 'paused'
    when s.is_unpaid and {{ param('unpaid') }} = 'exclude_from_first_failure' then 'unpaid'
    else 'counted'
  end as status_reason,
  {{ fx_to_eur(
       annualize('s.seats * s.unit_price_cents', 's.billing_interval', 's.month', 's.billing_anchor_month')
       ~ discount_factor('s.discount_rate'),
       's.currency', 's.month') }} / 100 as list_mrr_eur
from {{ ref('stg_subscription_month') }} as s
```

`annualize` et `discount_factor` sont des macros du pack ; `param` et `fx_to_eur` viennent du socle ([projet dbt](../../03-data-plane/construction/projet-dbt.md#macros-du-socle)).

## Précision

- Les produits restent entiers tant qu'on ne divise pas ; la division par 12 et la remise passent en `DECIMAL(20,8)`.
- L'oracle calcule en flottants et arrondit le total du mois ; le pack calcule en décimal et arrondit le total du mois. L'écart possible (≈ 10⁻⁹ €) ne change un centime que si un total tombe sur un demi-centime à 10⁻⁹ près. Si la recette montre un tel mois, c'est l'oracle qui sera corrigé (passage en `Decimal`), pas le pack.

## Méthode `stripe`

Les modèles `stg_stripe__*` reconstituent `subscription_month` à partir des lignes de facture, la seule trace historique de l'API :

1. Lignes `invoice_line` de type `subscription`, hors prorata, factures non annulées.
2. Montant net de la ligne : `amount_excluding_tax − Σ discount_amounts` (ou sans la soustraction si `discount: ignore`).
3. Intervalle du prix (`price.recurring.interval`, `interval_count`) : `month/1`, `year/1`, `month/3`…
4. Pour chaque fin de mois, la ligne dont la période `[period.start, period.end)` contient ce jour donne le montant ; un an se divise par 12, un trimestre par 3.
5. Essai : ligne à 0 pendant `trialing`. Avec `trial: include_at_planned_price`, le montant vient de `price.unit_amount × quantity`.
6. Impayé : facture `open` échue ou `uncollectible` → `is_unpaid`.
7. Devise : celle de la facture.

Le MRR Stripe de la recette diffère de celui de l'application, et c'est voulu : Stripe garde les sièges d'aujourd'hui, n'a pas de pause, et 19 comptes n'y sont pas. La méthode `stripe` a donc son propre oracle (`expected_mrr_stripe.json`, R4), calculé par le générateur à partir des objets Stripe qu'il émet.

## Cas limites

| Cas                                                                 | Traitement                                                                                                                                   |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Plusieurs abonnements pour un compte le même mois (méthode `table`) | Rejeté (`duplicate_key`) : l'entrée a un grain compte × mois ; une source à plusieurs lignes doit être agrégée en amont ou passer par Stripe |
| Remise de 100 %                                                     | `mrr_eur = 0`, statut `counted`, compte non payant                                                                                           |
| Montant négatif (avoir)                                             | Hors MRR : les avoirs ne sont pas des abonnements                                                                                            |
| Devise sans taux                                                    | Test bloquant `fx_rate_present`                                                                                                              |
| Mois sans ligne pour un compte                                      | Le compte n'existe pas ce mois-là ; aucun zéro n'est inventé                                                                                 |
