# ADR 03 — Les règles métier vivent dans le pack

Statut : proposé.

## Contexte

Le pack actuel décrit un modèle (`model.yaml`) et des correspondances de colonnes ; des macros dbt (`transform/macros/semforge.sql`, environ 340 lignes) génèrent les modèles Silver et Gold au runtime. Ce générateur ne savait pas exprimer le MRR : la règle a été écrite en Python (`revenue/mrr.py`) et appliquée **avant** le mapping. La définition signée contient `SUM(amount)` ; les choix qui font diverger les MRR (annuel, remise, essai, pause, devise) n'y sont pas. Ce qu'on signe ne contient pas ce qu'on prétend signer.

## Décision

- Les modèles d'un pack sont du **SQL dbt écrit à la main**, rangés dans le pack (`models/staging`, `models/gold`), avec leurs tests.
- Les **choix signables** sont des paramètres déclarés dans `pack.yaml`. Le build les passe à dbt en variables (`--vars`), tirées de la définition (brouillon ou signée) qu'il construit.
- Le **seul générateur** de la v1 transforme une liaison (stream + correspondance de colonnes + constantes) en modèle de staging : renommer, typer, dédoublonner. Aucune règle métier n'y entre.
- Aucune règle de calcul dans le Python du plane ni dans le TypeScript de l'app.

## Conséquences

- La définition signée porte tous les choix ; rejouer Bronze + définition redonne le même Gold.
- Un pack se relit comme du SQL et se teste avec des fixtures, sans le plane (`dbt build` sur DuckDB).
- Ajouter un pack demande d'écrire du SQL : c'est voulu tant qu'il y a peu de packs.
- Les packs `sales`, `finance`, `billing`, `crm`, `hr`, `inventory`, `purchase` ne sont pas portés : ils reviendront écrits sur ce format.

## Revoir quand

Trois packs écrits à la main partagent le même motif : en extraire une macro. Les packs brouillons générés pour des tables inconnues restent un sujet d'après la v1.
