# Chaîne de connaissance

L’ontologie n’est pas une couche de consommation du Gold. C’est la couche de connaissance métier qui fonde les mappings, les modèles de données et la couche sémantique.

Dans l’atelier, l’ordre d’écran reste : connecter les sources, puis lire l’ontologie proposée. Le moteur propose cette ontologie depuis le catalogue Discover. Un humain retient. Le Bronze vient après ce choix, pour construire.

Deux temporalités restent distinctes.

**Conception de la connaissance.** Domain Discovery, Ontology Engineering, Data Contracts. Le moteur propose depuis les sources. L’humain retient, corrige, et pose les règles de calcul.

**Intégration et matérialisation.** Sources → Discover → Domain Discovery → humain retient → modèle tenant → Bronze → dbt → Ossie → signature → lecture citée.

Le Canonical Knowledge Model est l’ontologie. Le modèle canonique dimensionnel est un autre objet. Il nomme la traduction pour le calcul. dbt le matérialise. Le contrat vivant est celui du tenant. Voir [ADR V2-18](decisions/adr-v2-18-modele-canonique.md), [ADR V2-19](decisions/adr-v2-19-domaine-tenant.md) et [ADR V2-21](decisions/adr-v2-21-ontologie-depuis-sources.md).

## Six couches

```text
1. Sources
   Connecteurs · Discover · catalogue
        │
2. Ontologie proposée
   Types · propriétés · identifiants · liens · mapping · questions
   Revue humaine
        │
3. Data Engineering
   Bronze · mapping retenu · transformation · qualité
        │
4. Data Modeling
   Silver · dimensions · faits · data marts
        │
5. Semantic Layer
   Métriques · dimensions · relations · définitions · règles de calcul
        │
6. Consommation
   Assistant · explorateur · BI · lecture citée · lignée de réponse
```

## Quatre objets, quatre questions

| Objet                                | Question                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| Ontologie, Canonical Knowledge Model | Qu’est-ce qu’un client ? Comment se rapporte-t-il aux autres concepts ?             |
| Mapping                              | Quelles sources portent ce concept, avec quel degré de certitude ?                  |
| Modèle canonique dimensionnel        | Comment représenter clients et commandes pour le calcul ? Contrat `canonical.yaml`. |
| Semantic Layer                       | Comment calculer et exposer la lecture aux consommateurs ?                          |

L’ontologie peut nommer un type. Elle ne décide pas seule une règle de calcul. Ces choix vivent dans le modèle tenant, puis sont signés.

L’ontologie n’est donc **pas** un générateur automatique du Semantic Layer. Un mapping et une validation relient les trois modèles.

## Contrat métier ↔ data

1. **Ontologie.** Un concept a un identifiant, des propriétés, des liens.
2. **Mapping.** Un stream et ses colonnes portent ce concept. Les identifiants se rapprochent ensuite, sans fusion : `same`, `narrower` ou `unresolved`.
3. **Modèle.** `canonical.yaml` nomme dimensions et faits. Aucun montant n’y vit.
4. **Semantic Layer.** Dimensions, métriques simples relues, questions exemples.

Le Semantic Layer se dérive d’un modèle de connaissance, puis se fige par signature.

## Quatre moteurs

| Moteur               | Job                                                         | Dans Semforge aujourd’hui                                       |
| -------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| Ontology Engine      | Types, propriétés, relations, hiérarchies, contraintes      | Proposition depuis Discover, modèle tenant retenu               |
| Domain Discovery     | Domaines candidats depuis le catalogue source               | `discovery.py` : `domain_candidates`                            |
| Mapping Engine       | Concepts ↔ sources physiques, identifiants, transformations | Proposeur après Discover : claims, liaisons, domaines candidats |
| Data Modeling Engine | Canonique, dimensions, faits, marts                         | `canonical.yaml` nommé ; dbt : Silver, Gold                     |
| Semantic Engine      | Métriques, dimensions, règles de lecture                    | Ossie signé, `lookup_entity`, `query_records`, `query_metric`   |

Aucun de ces moteurs ne publie un chiffre. La signature publie. La lecture citée lit.

## DDD, Data Mesh, contrats

- **DDD.** Un domaine retenu est un bounded context. Le langage ubiquitaire vit dans l’ontologie de ce domaine.
- **Data Mesh.** Un domaine possède son Data Product : ontologie, contrat, médaillon, modèle signé.
- **Data Contracts.** Entre l’ontologie et les pipelines : attentes d’identifiant, de grain, de colonnes.
- **Model-Driven.** L’ontologie assiste schémas, mappings, contrats, modèles dbt, Ossie et le contexte des agents. Elle ne les écrit pas toute seule.

Chaîne retenue :

**Sources → Domain Discovery → Ontology → Data Contracts → Data Engineering → Data Models → Semantic Layer → lecture citée.**

## Ontologie par domaine

Semforge retient une **ontologie par domaine métier**, plus un glossaire d’entreprise mince et des correspondances entre domaines.

Une ontologie globale unique bloquerait la gouvernance : Sales, Finance et Ops n’emploient pas le même `Customer`. Un terme partagé, s’il apparaît, se déclare dans le glossaire et dans `correspondences`.

## Place du proposeur actuel

Le moteur qui lit le catalogue source propose à la fois l’ontologie candidate et le mapping. Il n’active rien. Bronze vérifie ensuite les claims quand la copie est là.

## Lignée

Chaque réponse publiée remonte : source → mapping → modèle → publication → réponse. Voir [ADR V2-23](decisions/adr-v2-23-lignee-bout-en-bout.md).

## Hors chaîne

- Packs métier livrés comme porte d’entrée.
- OWL/RDF comme Gold.
- Text-to-SQL qui calcule un montant.
- Lecture live des sources.
- Génération automatique d’Ossie à partir de la seule ontologie.
- Fork Helix Foundry.
