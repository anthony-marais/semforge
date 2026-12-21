# Connecteurs

Le catalogue est fermé : trois connecteurs en v1, un de plus en v1.1. Chacun implémente la même interface (`extract/connectors/base.py`) : `config_schema`, `test`, `discover`, `extract(stream, mode, cursor)`.

## Postgres (`postgres`) — v1

Pour la base de l'application de l'éditeur.

| Champ      | Type                                | Défaut                                    |
| ---------- | ----------------------------------- | ----------------------------------------- |
| `host`     | texte                               | —                                         |
| `port`     | entier                              | 5432                                      |
| `database` | texte                               | —                                         |
| `user`     | texte                               | —                                         |
| `password` | **secret**                          | —                                         |
| `sslmode`  | `require`, `verify-full`, `disable` | `require` ; `disable` refusé hors atelier |
| `schemas`  | liste                               | `["public"]`                              |

- **Test** : contrôle de l'adresse résolue (`SOURCE_HOST_FORBIDDEN`, [sécurité](../../02-architecture/securite.md#isolation-dun-tenant-couche-par-couche)), connexion, `SELECT 1`, lecture de la liste des tables des schémas demandés.
- **Découverte** : `information_schema.tables` et `columns` (tables et vues) ; types Postgres convertis en types Arrow.
- **Extraction** : dlt `sql_database`, transaction en lecture seule, `statement_timeout` de 15 minutes, morceaux de 50 000 lignes.
- **Mode `append`** : sur une colonne curseur choisie (horodatage ou entier croissant).
- **Conseillé au client** : un utilisateur en lecture seule, sur une réplique si elle existe. L'écran donne le script SQL de création de cet utilisateur.

## Stripe (`stripe`) — v1

Pour la facturation. Reprend `bronze/ingest_stripe.py` (dlt `rest_api`).

| Champ           | Type                                                                             |
| --------------- | -------------------------------------------------------------------------------- |
| `account_label` | texte (affichage seulement)                                                      |
| `api_key`       | **secret** : clé restreinte `rk_live_…` en lecture sur les ressources ci-dessous |

| Stream              | Ressource                              | Mode v1 | Sert à                                                   |
| ------------------- | -------------------------------------- | ------- | -------------------------------------------------------- |
| `customer`          | `v1/customers`                         | full    | Comptes, devise, pays                                    |
| `subscription`      | `v1/subscriptions` (`status=all`)      | full    | État, essai, pause, annulation                           |
| `subscription_item` | `v1/subscription_items` par abonnement | full    | Prix, quantité                                           |
| `price`             | `v1/prices`                            | full    | Montant unitaire, intervalle                             |
| `coupon`            | `v1/coupons`                           | full    | Remises                                                  |
| `invoice`           | `v1/invoices`                          | full    | Statut, période, montants                                |
| `invoice_line`      | lignes de chaque facture, paginées     | full    | Montant net par période d'abonnement (MRR depuis Stripe) |

- **Test** : `GET v1/customers?limit=1`.
- **Montants** : gardés en unités mineures (centimes), comme l'API les donne. L'extraction ne divise pas et ne calcule pas de MRR.
- **Colonnes sensibles** : `customer.email`, `customer.phone`, `customer.address`, `customer.shipping`. Le nom du client est gardé : en B2B c'est le nom de l'entreprise, et le rapport en a besoin.
- **Débit** : respecte les en-têtes de limite ; `429` devient `SOURCE_RATE_LIMITED` (transitoire).
- **Tests** : un faux serveur Stripe de la recette sert les objets générés au format de l'API, pagination comprise ([recette](../../07-qualite/recette-editeur-saas.md)).

Revoir le mode : au-delà de ~200 000 factures, passer `invoice` et `invoice_line` en `append` sur `created` avec relecture des 35 derniers jours.

## CSV (`csv`) — v1

Une connexion CSV par tenant, créée au premier dépôt. Pas de configuration, pas de secret.

- Fichiers `.csv` et `.csv.gz`, 200 Mo au plus, ligne d'en-tête obligatoire.
- Un fichier = un stream, nommé d'après le fichier ; redéposer le même nom crée une nouvelle extraction de ce stream.
- Erreurs : `UPLOAD_INVALID` avec le détail (ligne, colonne, cause).

## HubSpot (`hubspot`) — v1.1

Pour les dimensions du compte (segment, propriétaire) et le rapprochement avec Stripe. Reprend `bronze/ingest_hubspot.py`.

| Champ                | Type                                                                   |
| -------------------- | ---------------------------------------------------------------------- |
| `access_token`       | **secret** : jeton d'application privée, lecture CRM                   |
| `stripe_id_property` | texte, optionnel : propriété de société qui porte l'identifiant Stripe |

| Stream      | Ressource                                              | Sert à                                                        |
| ----------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| `companies` | `crm/v3/objects/companies` (propriétés listées)        | Nom, domaine, pays, secteur, propriétaire, identifiant Stripe |
| `deals`     | `crm/v3/objects/deals` + association `deal_to_company` | Date de signature, montant tel quel                           |

Les contacts ne sont pas extraits. Le montant d'un deal est copié tel que l'API l'envoie ; il ne sert jamais au MRR.

## Ajouter un connecteur

1. Un fichier dans `extract/connectors/` qui implémente l'interface.
2. Son schéma de configuration (JSON Schema) et ses champs secrets.
3. Ses streams connus et leurs colonnes sensibles.
4. Un faux serveur ou une base de test, et les tests `test`, `discover`, `extract` en `full` et `append`.
5. Une ligne dans ce tableau et dans le [périmètre](../../00-cadrage/perimetre.md).

Règle : un connecteur entre au catalogue quand un pack en a besoin et qu'un client l'utilise.
