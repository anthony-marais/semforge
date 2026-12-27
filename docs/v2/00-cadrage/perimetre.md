# Périmètre V2

## Dans la V2

- Tout ce que la v1 tient déjà : auth, organisations, rôles, tenant, JWT, deux plans, Bronze, signature, `query_metric`, citation, explain, reconcile.
- Catalogue de connecteurs ouvert par familles. Un connecteur entre seulement s’il tient `test`, `discover`, `extract`, `preview`.
- Moteur d’ontologie en proposition : termes, clés, liaisons, packs ou domaines candidats.
- Activation humaine d’un pack. Plusieurs domaines par tenant.
- Médaillon dbt : Bronze, Silver, Gold. dbt seul calculateur.
- Atelier dbt de niveau poste de travail : DAG live, run de brouillon, impact, dérive, preview, historique.
- Ossie signé en Gold : datasets, champs, métriques, dimensions, `ai_context`.
- LLM outillé sur le modèle Ossie signé. Le code lit le chiffre.
- RAG pour les sources documentaires, hors chemin des montants.
- Reporting BI sur le modèle Gold signé.
- `saas_revenue` comme pack de preuve, plus comme plafond du produit.

## Hors V2 immédiate, ou hors produit

- SQL libre du lecteur sur les sources client.
- Zero-ETL : lire Postgres, Stripe ou HubSpot du client sans Bronze.
- L’IA qui produit un chiffre, y compris par text-to-SQL.
- Dépendances wickd, OGDA, nano-ontology, open-ontologies, Cube, NVIDIA Auto Ontology, SereneDB comme moteurs du produit. Concepts seulement, jusqu’à une décision d’intégration écrite.
- Fusion silencieuse d’identités.
- Terminal, Git client, `profiles.yml` libre dans le SaaS.
- Dashboards MetricFlow ou runtime Cube comme Gold.
- OWL/RDF comme modèle Gold. RDF peut servir le RAG documentaire.
- LTV, CAC, tant qu’un pack ne les définit pas et ne les signe pas.
- Facturation Semforge, tant que le billing reste hors promesse data.

## Preuve

`saas_revenue` reste jugeable par l’oracle recette. Un second domaine, même minimal, prouve que le pack n’est plus le produit. Un chiffre LLM cite la même version que le dashboard.
