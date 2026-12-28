# Ontologie V2

L’ontologie est le modèle de connaissance métier. Dans l’atelier, elle se lit juste après la connexion et la découverte des sources. Elle propose un langage. Elle ne publie pas. Elle ne calcule pas un chiffre.

## Place

Après Sources, avant Domaine. Un domaine retenu porte l’ontologie tenant : concepts, propriétés, relations, règles, concepts de métrique, contrat de données. Un `ontology.yaml` livré reste un exemple de forme. Un glossaire d’entreprise fixe les termes partagés. Le mapping rapproche ensuite le catalogue source et ces concepts.

L’Ontology Engine valide ce fichier : `bounded_context`, `kind` fermé, ids uniques, relations internes au domaine, aucun montant. L’identité servie est domaine, version et `ontology_hash`. Voir [ADR V2-13](../02-architecture/decisions/adr-v2-13-ontology-engine.md).

Un changement de version d’ontologie produit un blast radius : concepts, mapping, contrat, métriques, modèles dbt, objets canoniques et agents touchés. Check lit cette liste avant signature. Le live ne bouge pas. Voir [ADR V2-14](../02-architecture/decisions/adr-v2-14-blast-radius-ontologie.md).

## Modèle canonique

Le modèle canonique dimensionnel traduit les concepts en dimensions et faits. Le contrat vivant est celui du tenant. Un `canonical.yaml` livré reste un exemple de forme. `saas_revenue` nomme `dim_account` lié au concept `account`, attributs `account_id`, `name`, `plan`. `crm_company` n’entre pas dans cette dimension. Le modèle ne contient aucun montant. Voir [ADR V2-18](../02-architecture/decisions/adr-v2-18-modele-canonique.md).

## Construction de la connaissance

1. Lire le domaine : experts, documentation, processus, règles.
2. Nommer concepts, relations, hiérarchies, contraintes.
3. Distinguer concept métier et règle de calcul.
4. Déclarer le contrat attendu des pipelines.
5. Garder Ossie et les paramètres pour plus tard.

Cette couche ignore encore SAP, Stripe et le layout des tables.

## Domain Discovery

Après Discover, avant le mapping, Domain Discovery propose des domaines candidats depuis le catalogue source. Un humain retient. Voir [ADR V2-17](../02-architecture/decisions/adr-v2-17-domain-discovery.md) et [ADR V2-19](../02-architecture/decisions/adr-v2-19-domaine-tenant.md).

## Mapping

Après discover, le Mapping Engine :

1. Profile les streams.
2. Rapproche streams et concepts de l’ontologie.
3. Propose liaisons et packs candidats.
4. Vérifie chaque claim contre les données.
5. Exporte un brouillon Ossie de datasets, jamais un montant.

Un claim porte `status` (`verified` / `draft`), `evidence`, `provenance` et `confidence` entière. Setup · Ontology · Mapping montre pourquoi le claim est proposé. Voir [ADR V2-15](../02-architecture/decisions/adr-v2-15-mapping-explicable.md).

Un claim `correspondence` porte `same`, `narrower` ou `unresolved`. `hubspot.companies` reste plus étroit que le compte. `stripe.customer` et `public.accounts` restent ouverts tant que l’identité n’est pas validée. `same` n’apparaît qu’après une décision déjà tenue dans le registre. Les streams ne fusionnent pas. Voir [ADR V2-16](../02-architecture/decisions/adr-v2-16-mapping-identite.md).

Un humain active. La signature publie plus tard, sur le Gold.

## Sortie

- Ontologies de domaine : concepts, relations, règles, glossaire
- Claims de mapping, statut vérifié ou brouillon
- Graphe : domaines, concepts, sources, streams, inputs, packs
- Packs connus proposés
- Domaines candidats encore sans pack
- Brouillon Ossie : datasets et fields, jamais un montant

L’écran Setup · Ontology, juste après Sources, montre la connaissance puis le rapprochement. Le lecteur ne lit pas le brouillon.

## Trois modèles

L’ontologie dit ce qu’est un compte. Le modèle canonique nomme `dim_account`. Le Gold dit comment le stocker. Ossie dit comment calculer et exposer le MRR.

## Références

NVIDIA Auto Ontology et OGDA restent des références de mapping et d’export Ossie. Semforge garde la porte humaine et la signature. OWL/RDF n’est pas le Gold.

## Hors couche

Moteur de réponse. Text-to-SQL. Activation automatique. Publication sans signature. Génération automatique d’Ossie depuis la seule ontologie.
