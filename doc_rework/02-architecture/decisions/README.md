# Décisions

Les ADR de la reconstruction. Chacun dit ce qu'on décide, ce que ça coûte et quand le revoir. Statut commun : **proposé** le 26 novembre 2026, à accepter avant la tranche R0.

## ADR de la reconstruction

| #                                              | Décision                                                                            | Simplifie                                                               |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [01](adr-01-deux-plans-une-porte.md)           | Deux plans, une porte, l'API du plane réservée au control plane                     | — (on garde)                                                            |
| [02](adr-02-un-seul-chemin-de-donnees.md)      | Un seul chemin : Parquet → dbt/DuckDB → Postgres Gold                               | Iceberg, Kafka, événements SQLite, Silver pandas, OpenMetadata          |
| [03](adr-03-regles-metier-dans-le-pack.md)     | Les règles métier vivent dans le SQL du pack, paramétré par la définition signée    | `revenue/mrr.py`, générateur de modèles au runtime                      |
| [04](adr-04-gold-reconstruit-signer-publie.md) | Gold reconstruit en entier, bascule de schéma ; signer = publier le brouillon       | Silver incrémental, fusion Gold, empreintes de build                    |
| [05](adr-05-le-plane-possede-les-donnees.md)   | Le plane possède connexions, secrets, packs, détection, définitions, rapprochements | Double chiffrement, copie du catalogue, modèles de données dans le SaaS |
| [06](adr-06-identifiant-de-tenant.md)          | Un identifiant de tenant immuable, indépendant du slug                              | `planeLakeOrgId` et `catalogOrgId`                                      |
| [07](adr-07-file-planificateur-evenements.md)  | File Postgres avec dépendances, planificateur dans le worker, outbox vers le SaaS   | Bus d'événements, cron côté SaaS, sondage des échecs                    |
| [08](adr-08-code-par-capacite.md)              | Code du plane rangé par capacité                                                    | Couches héritées, réexports                                             |
| [09](adr-09-app-sans-site-marketing.md)        | Le nouveau dépôt ne contient que l'app                                              | ~17 000 lignes de site dans l'app                                       |
| [10](adr-10-assistant-sans-chiffre.md)         | L'assistant vit dans le plane ; le modèle ne voit jamais un chiffre                 | Chat générique à crédits                                                |

## ADR repris de l'existant

| ADR actuel                              | Sort                                                                               |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| 0001 — File `plane_meta`                | Repris, étendu par l'ADR 07 (dépendances, planificateur, outbox)                   |
| 0002 — Jeton et rôles Gold              | Repris ; la revendication `org` devient `tenant`, `act` s'ajoute pour l'usurpation |
| 0003 — Périmètre du moteur de métriques | Repris tel quel ; la lecture stock entre dans le périmètre                         |
| 0004 — Réseau du site client            | Repris ; le canal sortant se construit après la v1                                 |
| 0005 — Clean Architecture pragmatique   | Remplacé par l'ADR 08                                                              |
