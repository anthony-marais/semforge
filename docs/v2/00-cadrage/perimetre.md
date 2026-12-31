# Périmètre V2

## Dans la V2

- Tout ce que la v1 tient déjà : auth, organisations, rôles, tenant, JWT, deux plans, Bronze, signature, citation.
- Catalogue de connecteurs ouvert par familles. Un connecteur entre seulement s’il tient `test`, `discover`, `extract`, `preview`.
- Ontologie proposée depuis les sources : types, propriétés, identifiants, liens, mappings, règles de contrat, questions exemples.
- Domain Discovery après Discover : domaines candidats depuis le catalogue source.
- Mapping Engine : claims, liaisons, domaines candidats.
- Rétention humaine d’un domaine. Le plane compile le modèle tenant. Plusieurs domaines par tenant.
- Médaillon dbt : Bronze, Silver, Gold. dbt seul calculateur.
- Atelier dbt de niveau poste de travail : DAG live, run de brouillon, impact, dérive, preview, historique, lignée.
- Modèle signé en Gold : datasets, champs, métriques, dimensions, `ai_context`.
- Lecture publiée : `lookup_entity`, `query_records`, `query_metric`. Le code lit. La réponse cite.
- RAG pour les sources documentaires, hors invention de montant.
- Reporting BI sur le modèle Gold signé.
- Lignée de bout en bout : source, mapping, modèle, publication, réponse.

## Plus tard, décision écrite

- Versioning Git des définitions : une organisation relie un provider, Git mémorise, la signature publie. Voir [ADR V2-12](../02-architecture/decisions/adr-v2-12-versioning-git.md) et [versioning Git](../03-couches/versioning-git.md).
- Export OpenLineage.
- LLM de nommage d’ontologie, toujours en brouillon.

## Hors V2 immédiate, ou hors produit

- Packs métier livrés comme porte d’entrée. `saas_revenue` et `ops_health` sortent du produit.
- SQL libre du lecteur sur les sources client.
- Zero-ETL : lire Postgres, Stripe ou HubSpot du client sans Bronze.
- L’IA qui produit un chiffre, y compris par text-to-SQL.
- Fork Helix Foundry, HelixDB comme Gold, OWL/RDF comme Gold.
- Dépendances wickd, OGDA, nano-ontology, open-ontologies, Cube, NVIDIA Auto Ontology, SereneDB comme moteurs du produit. Concepts seulement, jusqu’à une décision d’intégration écrite.
- Fusion silencieuse d’identités.
- Terminal, client Git dans l’atelier, `profiles.yml` libre dans le SaaS.
- Dashboards MetricFlow ou runtime Cube comme Gold.
- Facturation Semforge, tant que le billing reste hors promesse data.

## Preuve

Un domaine découvert, retenu puis signé, prouve que le pack n’est plus la porte. Une question d’entité, de dimension ou d’agrégat cite la même version que le dashboard. La lignée remonte jusqu’à la source.
