# Chaîne de connaissance

L’ontologie n’est pas une couche de consommation du Gold. C’est la couche de connaissance métier qui fonde les mappings, les modèles de données et la couche sémantique.

Dans l’atelier, l’ordre d’écran reste : connecter les sources, puis lire l’ontologie. Le modèle de connaissance ne se déduit pas des tables. Domain Discovery lit le catalogue `discover`. Le Bronze vient après le choix du domaine, pour construire.

Deux temporalités restent distinctes.

**Conception de la connaissance.** Domain Discovery, Ontology Engineering, Data Contracts. Cette conception ignore encore SAP, Stripe et le layout des tables.

**Intégration et matérialisation.** Sources → Discover → Domain Discovery → humain retient → modèle tenant → Bronze → dbt → Ossie → signature.

Le Canonical Knowledge Model est l’ontologie. Le modèle canonique dimensionnel est un autre objet. Il nomme la traduction pour le calcul. dbt le matérialise. Le contrat vivant est celui du tenant. Voir [ADR V2-18](decisions/adr-v2-18-modele-canonique.md) et [ADR V2-19](decisions/adr-v2-19-domaine-tenant.md).

## Six couches

```text
1. Domaine métier
   Experts · documentation · processus · règles de gestion
        │
2. Ontologie métier
   Concepts · relations · hiérarchies · contraintes · glossaire
   Modèle conceptuel indépendant des sources techniques
        │
3. Data Engineering
   Ingestion · mapping · transformation · qualité
        │
4. Data Modeling
   Modèles canoniques · faits · dimensions · data marts
        │
5. Semantic Layer
   Métriques · dimensions · relations · définitions · règles de calcul
        │
6. Consommation
   BI · API · applications · agents · lecture citée
```

Semforge inverse l’approche répandue : sources → tables → transformations → modèles → indicateurs. Ici la connaissance métier précède les tables.

## Quatre objets, quatre questions

| Objet                                | Question                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| Ontologie, Canonical Knowledge Model | Qu’est-ce qu’un client ? Comment se rapporte-t-il aux autres concepts ?             |
| Mapping                              | Quelles sources portent ce concept, avec quel degré de certitude ?                  |
| Modèle canonique dimensionnel        | Comment représenter clients et commandes pour le calcul ? Contrat `canonical.yaml`. |
| Semantic Layer                       | Comment calculer le chiffre et l’exposer aux consommateurs ?                        |

L’ontologie peut nommer `Revenue`. Elle ne décide pas seule si le CA est HT, TTC, net des remises, ou reconnu à la livraison. Ces choix vivent dans les paramètres du pack et dans Ossie, puis sont signés.

L’ontologie n’est donc **pas** un générateur automatique du Semantic Layer. Un mapping et une validation relient les trois modèles.

## Contrat métier ↔ data

Exemple `Account` dans `saas_revenue` :

1. **Ontologie.** Un compte est une personne ou une organisation qui souscrit. Il a un identifiant, un nom, un plan. Il porte un abonnement.
2. **Mapping.** `public.accounts`, `stripe.customer`, `hubspot.companies` peuvent porter ce concept. Les identifiants se rapprochent ensuite, sans fusion : `same`, `narrower` ou `unresolved`.
3. **Modèle.** `canonical.yaml` nomme `dim_account` : `account_id`, `name`, `plan`. `crm_company` n’entre pas dans cette dimension.
4. **Semantic Layer.** Dimensions `plan`, `account_name`. Métriques `mrr`, `arr`, `paying_accounts`.

Le Semantic Layer se dérive d’un modèle de connaissance, puis se fige par signature. Il ne se déduit pas seulement de la structure des tables.

## Quatre moteurs

| Moteur               | Job                                                           | Dans Semforge aujourd’hui                                    |
| -------------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| Ontology Engine      | Concepts, propriétés, relations, hiérarchies, contraintes     | `ontology.yaml` par pack, glossaire d’entreprise             |
| Domain Discovery     | Packs livrés et domaines candidats depuis le catalogue source | `discovery.py` : `pack_candidates`, `domain_candidates`      |
| Mapping Engine       | Concepts ↔ sources physiques, identifiants, transformations   | Proposeur après Discover : claims, liaisons, packs candidats |
| Data Modeling Engine | Canonique, dimensions, faits, marts                           | `canonical.yaml` nommé ; pack dbt : Silver, Gold             |
| Semantic Engine      | Métriques, dimensions, règles de calcul                       | Ossie signé, `query_metric`                                  |

Aucun de ces moteurs ne publie un chiffre. La signature publie. `query_metric` lit.

## DDD, Data Mesh, contrats

- **DDD.** Un pack est un bounded context. Le langage ubiquitaire vit dans l’ontologie du domaine.
- **Data Mesh.** Un domaine possède son Data Product : ontologie, contrat, médaillon, Ossie signé.
- **Data Contracts.** Entre l’ontologie et les pipelines : attentes d’identifiant, de grain, de colonnes. Le pack déclare déjà ces attentes dans `inputs`.
- **Model-Driven.** L’ontologie assiste schémas, mappings, contrats, modèles dbt, Ossie et le contexte des agents. Elle ne les écrit pas toute seule.

Chaîne retenue :

**Domain → Ontology → Data Contracts → Data Engineering → Data Models → Semantic Layer.**

## Ontologie par domaine

Semforge retient une **ontologie par domaine métier**, plus un glossaire d’entreprise mince et des correspondances entre domaines.

Une ontologie globale unique bloquerait la gouvernance : Sales, Finance et Ops n’emploient pas le même `Customer`. Les packs `saas_revenue` et `ops_health` restent deux contextes. Un terme partagé, s’il apparaît, se déclare dans le glossaire et dans `correspondences`.

## Place du proposeur actuel

Le moteur qui lit le catalogue source reste utile. Il n’est plus l’ontologie. Il est le **Mapping Engine** : il rapproche les sources du modèle de connaissance déjà posé, propose des liaisons, et n’active rien. Bronze vérifie ensuite les claims quand la copie est là.

## Hors chaîne

- OWL/RDF comme Gold.
- Text-to-SQL qui calcule un montant.
- Génération automatique d’Ossie à partir de la seule ontologie.
- Ontologie construite uniquement depuis les tables, sans modèle métier.
