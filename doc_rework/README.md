# Semforge — dossier de reconstruction

Ce dossier décrit Semforge comme si on le reconstruisait de zéro dans un nouveau dépôt : ce que l'app fait, comment elle se découpe, dans quel ordre la construire, et ce qu'on simplifie par rapport au dépôt actuel. Il ne remplace pas `docs/` : il s'appuie dessus et tranche là où l'existant a accumulé des chemins parallèles.

Rédigé du 26 novembre au 19 décembre 2026, à partir de l'état du 18 novembre (branche `impl/assistant-arr` : W0 à W7 faits, MRR et ARR signés, lecteur, assistant, PBIP).

## En une phrase

Un éditeur SaaS européen branche sa base applicative et Stripe ; Semforge calcule le MRR selon des choix écrits, le sponsor signe la définition, et chaque chiffre lu ensuite (écran, assistant, Power BI) cite sa version signée, sa fraîcheur et sa qualité.

## Ce qui ne change pas

- Deux plans, deux bases, une seule porte : le control plane (SaaS) et le data plane (là où vivent les données).
- Un chiffre sort d'un seul endroit : `query_metric` sur le Gold signé.
- L'IA ne produit jamais un chiffre.
- Le Bronze est fidèle et rejouable, les tests bloquent avant publication, le retour arrière existe.
- La pile : Next.js, tRPC, Prisma et Better Auth côté SaaS ; Python, FastAPI, dlt, dbt avec DuckDB, Postgres et SeaweedFS côté plane.

## Ce qui change

1. **Un seul chemin de données** : Parquet, puis dbt sur DuckDB, puis Postgres Gold. Iceberg, Kafka, les événements SQLite et le Silver pandas disparaissent.
2. **Les règles métier vivent dans le pack** : SQL dbt écrit à la main et paramètres signés. Plus de règle en Python à côté (`revenue/mrr.py`), plus de générateur de modèles au runtime.
3. **Le Gold se reconstruit en entier puis bascule d'un coup.** Signer, c'est publier le brouillon vérifié.
4. **Le data plane possède tout ce qui est donnée** : connexions et secrets, packs, signatures de détection, définitions, rapprochements. Le control plane garde les comptes, le routage vers le bon plane, les notifications et l'audit.
5. **Un seul identifiant de tenant**, immuable.
6. **Un pack au départ** (`saas_revenue`) et trois connecteurs (Postgres, Stripe, CSV) ; HubSpot suit en v1.1.
7. **Le control plane perd ce qui ne sert pas le wedge** : leads, crédits, chat générique, commandes, la façade « extract » façon Airbyte, le catalogue de 99 connecteurs et le site marketing.
8. **Le code du plane s'organise par capacité** (connexions, runs, construction, sémantique…), sans couches héritées ni modules de réexport.

Le détail, avec la raison et le moment où revoir chaque choix : [simplifications du data plane](03-data-plane/simplifications.md), [simplifications du control plane](04-control-plane/simplifications.md), [décisions](02-architecture/decisions/README.md).

## Arborescence

```text
doc_rework/
├── 00-cadrage/                  pourquoi, périmètre, règles, glossaire
├── 01-produit/                  promesse, parcours, rôles
│   └── ecrans/                  un fichier par écran
├── 02-architecture/             vue d'ensemble, dépôt, frontière, placements, sécurité
│   └── decisions/               ADR de la reconstruction
├── 03-data-plane/               le plane simplifié
│   ├── stockage/                base du plane, lac
│   ├── socle/                   configuration, tenant, jeton, droits
│   ├── api/                     principes, routes
│   ├── runs/                    file, worker, planificateur, codes d'erreur
│   ├── extraction/              connexions, chargement, connecteurs
│   ├── construction/            dbt + DuckDB, publication Gold
│   ├── packs/                   registre, détection, activation et liaisons
│   ├── semantique/              Ossie, signature, query_metric
│   ├── assistant/               outils, modèle local, évaluation
│   ├── exports/                 rapports, PBIP
│   └── statut-et-lignage/       statut, lignage
├── 04-control-plane/            le SaaS simplifié
│   └── modules/                 un fichier par module
├── 05-packs/
│   ├── revenus-saas/            le pack du wedge, de l'entrée au rapport
│   └── gabarit/                 comment ajouter un pack
├── 06-contrats/                 JWT, pack.yaml, Ossie, rapport, événements
├── 07-qualite/                  tests, recette, suite d'attaque, CI
├── 08-exploitation/             atelier local, installation, secrets, sauvegarde, observabilité
└── 09-plan-de-reconstruction/   tranches, correspondance ancien → nouveau, à reprendre
```

## Ordre de lecture

- Comprendre le produit : [00-cadrage](00-cadrage/README.md), puis [01-produit](01-produit/README.md).
- Coder : [02-architecture](02-architecture/README.md), puis [03-data-plane](03-data-plane/README.md) ou [04-control-plane](04-control-plane/README.md), puis [05-packs](05-packs/README.md) et [06-contrats](06-contrats/README.md).
- Piloter la reconstruction : [09-plan-de-reconstruction](09-plan-de-reconstruction/README.md), puis [07-qualite](07-qualite/README.md).

## Conventions

- Français dans les docs, anglais dans le code et les identifiants.
- **v1** : ce que la reconstruction livre (tranches R0 à R8). **v1.1** : la suite immédiate du pack (tranches R9 à R12). **Plus tard** : l'expansion.
- Chaque exigence testable nomme sa preuve : une commande ou un test.
- Un chemin cité désigne le nouveau dépôt, sauf dans une colonne « Avant », « Aujourd'hui » ou « actuel », dans [09-plan-de-reconstruction](09-plan-de-reconstruction/README.md), et quand le texte dit « aujourd'hui » ou « dépôt actuel ». Les chemins `docs/…` désignent toujours la documentation actuelle.
- Une décision qui reste à prendre est marquée **À trancher**, avec la tranche où elle se tranche.
