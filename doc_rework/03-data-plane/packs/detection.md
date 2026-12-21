# Détection

Proposer, pour chaque pack, quelle connexion et quel stream alimentent chacune de ses entrées, avec la correspondance des colonnes. Une proposition se lit et se corrige ; elle ne décide rien.

`GET /v1/domains/proposals`. Calcul à la demande, sur les streams découverts du tenant (pas besoin d'avoir chargé).

## Ce qui est comparé

Chaque entrée d'un pack déclare, pour chaque méthode qu'elle accepte :

- les connecteurs admis (`postgres`, `csv` pour `table` ; `stripe` pour `stripe`) ;
- pour `table` : des indices de nom de stream et, pour chaque colonne canonique, son type et ses synonymes ;
- pour `stripe` : la liste des streams Stripe nécessaires.

```yaml
inputs:
  subscription_month:
    methods:
      table:
        connectors: [postgres, csv]
        stream_hints: [subscription_month, subscriptions_monthly, mrr_input]
      stripe:
        connectors: [stripe]
        streams:
          [
            customer,
            subscription,
            subscription_item,
            price,
            coupon,
            invoice,
            invoice_line,
          ]
    columns:
      account_id:
        {
          type: string,
          required: true,
          synonyms: [customer_id, account, client_id],
        }
      month:
        {
          type: date,
          required: true,
          synonyms: [period, period_start, month_start],
        }
      seats:
        {
          type: integer,
          required: true,
          synonyms: [quantity, licences, seat_count],
        }
```

## Score d'un stream pour une entrée `table`

1. Les noms sont comparés en minuscules, sans `_` ni `-`.
2. Une colonne canonique est trouvée si une colonne du stream porte son nom ou un synonyme **et** a un type compatible.
3. `score = colonnes requises trouvées / colonnes requises`, plus 0,1 si le nom du stream (sans schéma) est dans les indices, plafonné à 1.
4. Le stream est candidat si `score ≥ 0,8`.

| Type canonique | Types source compatibles                                              |
| -------------- | --------------------------------------------------------------------- |
| `string`       | tous                                                                  |
| `integer`      | entiers, numériques sans décimale, texte (conversion testée au build) |
| `decimal`      | entiers, numériques, texte                                            |
| `date`         | date, horodatage, texte                                               |
| `boolean`      | booléen, entier, texte                                                |

## Score pour une entrée `stripe`

1,0 si une connexion Stripe du tenant a tous les streams demandés ; sinon pas candidat.

## Ce qui n'est jamais candidat

Les streams de la liste d'exclusion (`*_backup_*`, `tmp_*`, `stg_*`, `_prisma_migrations`, tables de journalisation connues) et les streams désélectionnés explicitement par l'utilisateur.

## Proposition

Pour chaque entrée : les candidats triés par score, chacun avec `columns_map` (canonique → source), les colonnes requises manquantes et le score. Le meilleur candidat est pré-rempli à l'activation. À score égal, l'ordre des méthodes dans `pack.yaml` départage ; puis le nom de stream le plus court.

Un pack est proposé si chacune de ses entrées requises a au moins un candidat. Son score est le plus faible des scores de ses entrées requises.

## Jeu de vérification

La recette sert de banc : la CI vérifie que, sur la base applicative de l'éditeur fictif et son compte Stripe,

- `saas_revenue` est proposé avec `public.subscription_month` pour `subscription_month` en méthode `table`, toutes colonnes trouvées ;
- la méthode `stripe` est proposée aussi, à score 1,0 ;
- aucune table de bruit n'est candidate.

## Ce qui disparaît

La détection générique (`detect/`, ~2 700 lignes : analyse de colonnes, scores multicritères, signatures de plateforme, lexiques) cède la place à ces signatures déclarées par chaque pack. Elle reviendra si le nombre de packs ou de schémas clients le justifie ([simplifications](../simplifications.md)).
