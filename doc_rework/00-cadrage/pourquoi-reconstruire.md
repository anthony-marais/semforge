# Pourquoi reconstruire

Le dépôt actuel a prouvé la chaîne du wedge. Il porte aussi tout ce qu'on a essayé pour y arriver. La reconstruction garde la chaîne et laisse les essais.

## Ce que l'existant prouve

Sur la recette « éditeur SaaS » (220 comptes, 24 mois, divergences voulues), la chaîne complète tourne :

- connexion Postgres, chargement Bronze, construction dbt + DuckDB, publication Gold Postgres ;
- MRR et ARR signés, égaux chaque mois à l'oracle `recette/editeur-saas/expected_mrr.json` ;
- `query_metric` rend la valeur, la version, la fraîcheur et la qualité ;
- l'écran lecteur affiche le MRR signé ; l'assistant répond « MRR de mars » en citant `mrr@version` et refuse la LTV ;
- un PBIP se compile depuis le Gold sans y écrire un montant ;
- la file `plane_meta` (verrou `FOR UPDATE SKIP LOCKED`), le jeton EdDSA de 5 minutes, les rôles Gold par tenant, la suite d'attaque, le rendu d'installation `heberge` / `site-client`.

Ces pièces passent dans la nouvelle app ([à reprendre](../09-plan-de-reconstruction/a-reprendre.md)).

## Ce qui pèse

### Data plane

Environ 23 300 lignes de Python réparties en 30 sous-paquets, avec plusieurs chemins pour la même chose :

| Chemin parallèle                                                              | Où                                                                                | Usage réel                                   |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------- |
| Commit Iceberg du Bronze, catalogue SQL, migration                            | `bronze/commits.py`, `lake/iceberg_catalog.py`, `meta/migrate_iceberg_catalog.py` | Coupé par défaut (`BRONZE_COMMIT_ICEBERG=0`) |
| Silver pandas à côté de dbt                                                   | `silver/transform.py`                                                             | Chemin hérité                                |
| Événement `mdp.bronze.landed` (SQLite, Kafka en option)                       | `pipeline/events.py`                                                              | Lu seulement par deux tests                  |
| Couture SeaTunnel                                                             | `bronze/seatunnel_seam.py`                                                        | Aucun                                        |
| Publication OpenMetadata                                                      | `catalog/`                                                                        | Optionnelle, non branchée par défaut         |
| Modules de réexport                                                           | `pipeline/`, `semantics/`, `metrics.py`, `storage.py`, `iceberg_catalog.py`       | Compatibilité                                |
| Détection générique (structure, graphe, relations souples, profils, PII, jev) | `detect/` (≈ 2 000 lignes)                                                        | Le wedge a un catalogue fermé                |
| Packs clients signés Ed25519, overlays `extends`, auteur LLM                  | `packs/`                                                                          | Pas de client qui écrit un pack              |
| Silver incrémental, Gold fusionné par clé, empreintes de build                | `transformation/silver_state.py`, `gold_state.py`, `meta/fingerprints.py`         | Volumes du wedge reconstruits en secondes    |

Surtout : **la règle du MRR vit en Python, hors de la définition signée.** `revenue/mrr.py` évalue sièges, remise, annuel, essai, pause et devise avant le mapping. La définition Ossie signée contient `SUM(amount)`. Ce qu'on signe ne contient pas les choix qu'on prétend signer.

Deux formats de rapport coexistent (`signed_mrr.json` à widgets, `mrr_overview.json` à pages). Huit packs existent (`saas_revenue`, `sales`, `finance`, `billing`, `crm`, `hr`, `inventory`, `purchase`) quand le wedge en vend un.

### Control plane

Environ 105 600 lignes TS/TSX, dont environ 16 900 pour le site marketing.

- 31 modèles Prisma, dont 10 du kit sans usage pour le wedge : `Lead`, `AiChat`, `CreditBalance`, `CreditTransaction`, `CreditDeductionFailure`, `Order`, `OrderItem`, `Subscription`, `SubscriptionItem`, `BillingEvent`.
- Une façade « house extract » façon Airbyte (sources, destinations, connections, jobs, alertes de workspace persistés dans `.run/`) : environ 5 900 lignes et un catalogue généré de 99 tuiles, pour trois connecteurs réellement branchés.
- Le catalogue de détection est copié du plane vers la base SaaS (`PlatformSignature`, `PlatformLexicon`) puis renvoyé au plane à chaque détection, avec un cache de 10 minutes.
- Deux identifiants de tenant : `planeLakeOrgId(slug)` pour le lac, `catalogOrgId()` pour le catalogue.
- Les secrets de source sont chiffrés côté SaaS (AES-GCM), renvoyés au plane à chaque soumission, rescellés côté plane (Fernet). Deux chemins de chiffrement, et le mot de passe d'une base cliente traverse le SaaS à chaque run.
- Six rôles membres, dont deux (`domainReferent`, `operator`) sans écran à eux.
- Des données métier dans la base SaaS : `MatchPair` contient des noms et des e-mails de comptes clients.

## Objectifs

| Objectif                                        | Mesure                                                                                                                                                                                        |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Un seul chemin par besoin                       | Aucun module « legacy », « compat » ou réexport ; aucun drapeau qui choisit entre deux moteurs                                                                                                |
| La définition signée contient toutes ses règles | Rejouer Bronze + définition signée redonne le même Gold, octet pour octet sur les tables de faits                                                                                             |
| Un plane lisible                                | Ordre de grandeur visé : 8 000 à 10 000 lignes de Python hors tests ; aucun fichier au-delà de ~400 lignes                                                                                    |
| Une app lisible                                 | Ordre de grandeur visé : environ 15 000 lignes TS/TSX hors tests et composants `ui/` ([taille visée](../04-control-plane/structure-du-code.md#taille-visée)) ; aucun modèle Prisma sans écran |
| Une preuve rejouable                            | `make recette` va de la base vide au MRR signé cité par l'assistant, en moins de 10 minutes                                                                                                   |
| Aucune régression de sécurité                   | La suite d'attaque actuelle passe sur la nouvelle app avant la première démo                                                                                                                  |

Les tailles sont des repères, pas des quotas. Elles servent à repérer une capacité qui regrossit.

## Risques et parades

| Risque                                | Parade                                                                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Effet tunnel : des semaines sans démo | Tranches verticales, chacune finit par une preuve ([tranches](../09-plan-de-reconstruction/tranches.md)) ; l'ancien dépôt reste la démo jusqu'à R6 |
| Perdre les cas limites appris         | Porter d'abord la recette, l'oracle et la suite d'attaque ; ils jugent la nouvelle app                                                             |
| Regrossir                             | [Règles de simplicité](regles-de-reconstruction.md#règles-de-simplicité) ; toute exception passe par un ADR                                        |
| Simplifier trop                       | Chaque retrait note quand le revoir ([registre](../03-data-plane/simplifications.md))                                                              |
