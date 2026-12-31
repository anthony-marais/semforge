# Synthèse de veille

| Case              | Référence                    | Traduction Semforge                                       |
| ----------------- | ---------------------------- | --------------------------------------------------------- |
| Atelier dbt       | wickd                        | Build vivant, impact, dérive, preview                     |
| Proposition       | OGDA, NVIDIA                 | Discovery source, claims draft ou vérifiés, humain active |
| Contrat Gold      | Cube (idées), Ossie (format) | Ossie signé, `query_metric`                               |
| Gouvernance agent | nano-ontology                | Règles hors prompt, jeton, audit                          |
| Ontologie métier  | Palantir, Coyle              | Domaine avant sources, termes d’abord, logique hors LLM   |
| Documents         | open-ontologies              | Citations, contradictions                                 |
| Cycle de vie      | open-ontologies + nano       | Diff, blast radius, signature                             |
| Lecture / RAG     | SereneDB                     | Exécute ; ne définit pas                                  |

## Concepts à garder

Atelier dbt vivant. Proposeur + vérificateur. Construction aveugle aux questions. Export Ossie. Grounding avant action. Règles hors prompt. Acteur porté par le jeton. Migration revue. Faits cités. Vues et catalogue agent. Politique dans la couche sémantique. Ontologie de domaine avant mapping. Glossaire avant nouveaux packs. Validation de la demande assistant contre le catalogue signé.

## À laisser dehors

Dépendances des sept projets. Agent qui calcule. Cube ou MetricFlow comme Gold. Zero-ETL. OWL comme Gold. Ontologie globale unique. Actions d’écriture Palantir. Terminal, client Git dans l’atelier, SQL libre lecteur. Pré-agrégations à la place de la bascule.

Le versioning Git des définitions est un chantier Semforge ultérieur. Il ne reprend pas le Git local de wickd. Voir [ADR V2-12](../02-architecture/decisions/adr-v2-12-versioning-git.md).

OGDA est le seul de la veille ontologie qui exporte déjà Ossie. C’est le pont le plus court vers le contrat Semforge, en concepts, pas en code.

Les talks Palantir et Coyle sont une veille de méthode, pas un huitième projet à intégrer. Détail : [vidéos — ontologie, gouvernance, agents](videos-ontologie-agents.md).
