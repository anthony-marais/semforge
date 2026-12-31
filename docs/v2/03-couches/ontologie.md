# Ontologie V2

L’ontologie est le modèle de connaissance métier. Dans l’atelier, le moteur la propose juste après la connexion et la découverte des sources. Elle propose un langage. Elle ne publie pas. Elle ne calcule pas un chiffre.

## Place

Après Sources, avant Domaine. Un domaine candidat porte types, propriétés, identifiants, liens, mappings, règles de contrat et questions exemples. Un humain retient. Le modèle tenant compilé est l’ontologie vivante : concepts, propriétés, relations, règles, concepts de métrique, contrat de données. Un glossaire d’entreprise fixe les termes partagés.

L’Ontology Engine valide ce fichier : `bounded_context`, `kind` fermé, ids uniques, relations internes au domaine, aucun montant. L’identité servie est domaine, version et `ontology_hash`. Voir [ADR V2-13](../02-architecture/decisions/adr-v2-13-ontology-engine.md) et [ADR V2-21](../02-architecture/decisions/adr-v2-21-ontologie-depuis-sources.md).

Un changement de version d’ontologie produit un blast radius : concepts, mapping, contrat, métriques, modèles dbt, objets canoniques, nœuds de lignée et agents touchés. Check lit cette liste avant signature. Le live ne bouge pas. Voir [ADR V2-14](../02-architecture/decisions/adr-v2-14-blast-radius-ontologie.md).

## Modèle canonique

Le modèle canonique dimensionnel traduit les concepts en dimensions et faits. Le contrat vivant est celui du tenant. `canonical.yaml` nomme les dimensions liées aux concepts et leurs attributs. Le modèle ne contient aucun montant. Voir [ADR V2-18](../02-architecture/decisions/adr-v2-18-modele-canonique.md).

## Construction de la connaissance

1. Discover lit le catalogue source, y compris PK et FK.
2. Domain Discovery découpe des domaines métier. Une clé hub partagée reste une référence.
3. Un LLM local peut nommer en brouillon. Sans modèle, les candidats déterministes restent.
4. L’Ontology Engine propose types, propriétés, identifiants et liens.
5. Le Mapping Engine propose liaisons, avec provenance et confiance.
6. Un humain retouche les candidats, retient, puis peut corriger le brouillon.
7. Les règles de calcul restent dans le modèle tenant, puis sont signées.

Voir [ADR V2-17](../02-architecture/decisions/adr-v2-17-domain-discovery.md), [ADR V2-24](../02-architecture/decisions/adr-v2-24-domain-discovery-metier.md) et [ADR V2-19](../02-architecture/decisions/adr-v2-19-domaine-tenant.md).

## Mapping

Après discover, le Mapping Engine :

1. Profile les streams.
2. Rapproche streams et concepts proposés.
3. Propose liaisons et domaines candidats.
4. Vérifie chaque claim contre les données, une fois le Bronze là.
5. Exporte un brouillon Ossie de datasets, jamais un montant.

Un claim porte `status` (`verified` / `draft`), `evidence`, `provenance` et `confidence` entière. Setup · Ontology · Mapping montre pourquoi le claim est proposé. Voir [ADR V2-15](../02-architecture/decisions/adr-v2-15-mapping-explicable.md).

Un claim `correspondence` porte `same`, `narrower` ou `unresolved`. Les streams ne fusionnent pas. Voir [ADR V2-16](../02-architecture/decisions/adr-v2-16-mapping-identite.md).

Un humain retient. La signature publie plus tard, sur le Gold.

## Sortie

- Ontologies de domaine : concepts, propriétés, relations, règles, glossaire
- Claims de mapping, statut vérifié ou brouillon
- Graphe : domaines, concepts, sources, streams, inputs
- Domaines candidats
- Questions exemples, jamais un montant
- Brouillon Ossie : datasets et fields, jamais un montant

L’écran Setup · Ontology, juste après Sources, montre la connaissance puis le rapprochement. Le lecteur ne lit pas le brouillon.

## Trois modèles

L’ontologie dit ce qu’est un concept. Le modèle canonique nomme dimensions et faits. Le Gold dit comment les stocker. Ossie dit comment lire.

## Références

NVIDIA Auto Ontology et OGDA restent des références de mapping et d’export Ossie. Helix Foundry reste une référence de parcours : ontologie depuis les sources, revue humaine, questions citées. Semforge garde la porte humaine, le médaillon dbt et la signature. OWL/RDF n’est pas le Gold. Voir [vidéos — ontologie, gouvernance, agents](../04-veille/videos-ontologie-agents.md).

## Hors couche

Moteur de réponse. Text-to-SQL. Activation automatique. Publication sans signature. Génération automatique d’Ossie depuis la seule ontologie. Pack livré comme ontologie d’activation.
