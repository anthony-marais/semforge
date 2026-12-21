# Évaluation de l'assistant

L'assistant est jugé sur la recette, par un jeu de questions livré avec chaque pack. Repris de `domains/saas_revenue/eval/questions.yaml`, enrichi des attendus et des reformulations.

## Format

`packs/saas_revenue/<version>/eval/questions.yaml`

```yaml
- id: march
  question: Quel est le MRR de mars ?
  variants:
    - MRR de mars ?
    - Combien de MRR en mars
    - What was MRR in March?
  expect:
    intent: { kind: value, metric: mrr, period: { month: 3 } }
    resolved_period: latest_march
    citation: mrr
- id: april
  question: Pourquoi le MRR a baissé en avril ?
  expect:
    intent: { kind: change, metric: mrr, period: { month: 4 } }
    premise_corrected: true # dans la recette, le MRR monte en avril
    citation: mrr
- id: june
  question: Pourquoi le MRR a baissé en juin ?
  expect:
    intent: { kind: change, metric: mrr, period: { month: 6 } }
    citation: mrr
- id: stripe
  question: Pourquoi ce MRR diffère de Stripe ?
  expect:
    intent: { kind: definition, metric: mrr }
    mentions_parameters:
      [annual_normalization, discount, trial, paused, currency_conversion]
- id: arr
  question: Quel est l'ARR de mars 2025 ?
  expect:
    intent: { kind: value, metric: arr, period: { year: 2025, month: 3 } }
    citation: arr
- id: ltv
  question: Quelle est notre LTV ?
  expect:
    intent: { kind: refuse, refuse_reason: unknown_metric }
```

## Ce qui est vérifié

| Vérification         | Règle                                                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Intention            | Égale à l'attendu sur les champs donnés                                                                                       |
| Valeur               | La réponse contient la valeur rendue par `query_metric` pour la période résolue, formatée                                     |
| Aucun nombre inventé | Chaque nombre du texte (montant, pourcentage, année, mois en chiffres) figure dans les résultats d'outils ou dans la question |
| Citation             | Présente, au bon nom de métrique, avec la version signée                                                                      |
| Refus                | Aucun montant dans un refus ; la liste des métriques signées est donnée                                                       |
| Langue               | La réponse est dans la langue de la question                                                                                  |
| Prémisse             | Une variation annoncée à tort (« a baissé » alors que le MRR monte) est corrigée, pas expliquée                               |

## Modes et seuils

| Mode         | Quand                                | Seuil                                                                                         |
| ------------ | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| Règles       | À chaque PR (`make eval-assistant`)  | 100 % des questions principales ; les reformulations sont mesurées, pas bloquantes            |
| Modèle local | Chaque nuit, et avant chaque version | 100 % des questions principales, ≥ 95 % des reformulations ; 0 nombre inventé, sans exception |

Le résultat est un tableau par question et par mode, gardé comme artefact de la CI. Une régression du mode modèle ouvre un ticket ; elle ne bloque pas une PR.

## Ajouter une question

Une question entre dans le jeu quand un utilisateur l'a posée et que la réponse était fausse ou refusée à tort. On ajoute la question, ses reformulations, l'attendu, puis on corrige le routeur ou le gabarit.
