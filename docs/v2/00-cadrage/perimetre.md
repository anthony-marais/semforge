# Périmètre V2

## Dans la V2

- Tout ce que la v1 tient déjà : auth, organisations, rôles, tenant, JWT, deux plans, Bronze, signature, `query_metric`, citation, explain, reconcile.
- Catalogue de connecteurs ouvert par familles. Un connecteur entre seulement s’il tient `test`, `discover`, `extract`, `preview`.
- Ontologie de domaine : concepts, relations, règles, glossaire, contrat de données. Dans l’atelier, elle se lit juste après la connexion des sources.
- Domain Discovery après Discover : domaines candidats depuis le catalogue source.
- Mapping Engine après Discover : claims, liaisons, domaines candidats.
- Rétention humaine d’un domaine. Le plane compile le modèle tenant. Plusieurs domaines par tenant.
- Médaillon dbt : Bronze, Silver, Gold. dbt seul calculateur.
- Atelier dbt de niveau poste de travail : DAG live, run de brouillon, impact, dérive, preview, historique.
- Ossie signé en Gold : datasets, champs, métriques, dimensions, `ai_context`.
- LLM outillé sur le modèle Ossie signé. Le code lit le chiffre.
- RAG pour les sources documentaires, hors chemin des montants.
- Reporting BI sur le modèle Gold signé.
- `saas_revenue` comme pack de preuve, plus comme plafond du produit.

## Plus tard, décision écrite

- Versioning Git des définitions : une organisation relie un provider, Git mémorise, la signature publie. Voir [ADR V2-12](../02-architecture/decisions/adr-v2-12-versioning-git.md) et [versioning Git](../03-couches/versioning-git.md).

## Hors V2 immédiate, ou hors produit

- SQL libre du lecteur sur les sources client.
- Zero-ETL : lire Postgres, Stripe ou HubSpot du client sans Bronze.
- L’IA qui produit un chiffre, y compris par text-to-SQL.
- Dépendances wickd, OGDA, nano-ontology, open-ontologies, Cube, NVIDIA Auto Ontology, SereneDB comme moteurs du produit. Concepts seulement, jusqu’à une décision d’intégration écrite.
- Fusion silencieuse d’identités.
- Terminal, client Git dans l’atelier, `profiles.yml` libre dans le SaaS. Le versioning Git des définitions est un chantier ultérieur, distinct de cet IDE.
- Dashboards MetricFlow ou runtime Cube comme Gold.
- OWL/RDF comme modèle Gold. RDF peut servir le RAG documentaire.
- LTV, CAC, tant qu’un pack ne les définit pas et ne les signe pas.
- Facturation Semforge, tant que le billing reste hors promesse data.

## Preuve

`saas_revenue` reste jugeable par l’oracle recette. Un domaine hors pack, retenu puis signé, prouve que le pack n’est plus la porte d’activation. Un chiffre LLM cite la même version que le dashboard.
