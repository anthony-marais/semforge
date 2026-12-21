# 03 — Data plane

Le service qui extrait, stocke, construit, signe et sert les chiffres. Deux processus, une base Postgres, un bucket. Cette page le résume ; les dossiers le détaillent capacité par capacité, dans le même ordre que le code.

## En une page

| Pièce                     | Rôle                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `plane-api` (FastAPI)     | Reçoit les commandes du control plane et répond aux lectures. Ne fait aucun travail long : il crée des runs   |
| `plane-worker`            | Prend les runs dans la file, extrait, construit, publie. Planifie les rafraîchissements. Livre les événements |
| Postgres `plane`          | Métadonnées (schéma `plane`) et Gold (schémas `g_<tenant>__<domain>`)                                         |
| Bucket `lake` (SeaweedFS) | Bronze, exports Silver et rejets, artefacts de build                                                          |
| DuckDB                    | Bibliothèque. Un fichier jetable par build, supprimé à la fin                                                 |
| Modèle local (optionnel)  | Rend l'intention d'une question pour l'assistant                                                              |

## La chaîne

```mermaid
flowchart LR
  C[Connexion] -->|run load| X[Extraction<br/>dlt → Parquet]
  X --> L[Atterrissage<br/>lac + manifeste]
  L --> G{Porte}
  G -->|acceptée| E[(plane.extracts)]
  G -->|refusée| R[Gardée pour diagnostic]
  E -->|run build : épingle les extractions| P[Projet dbt jetable<br/>pack + liaisons + paramètres]
  P --> D[dbt build sur DuckDB<br/>staging → gold + tests]
  D -->|test bloquant en échec| F[Rien n'est publié]
  D --> S[Export Silver + rejets]
  D --> N[g_tenant__domain__next]
  N -->|bascule| GD[(Gold draft ou live)]
  GD --> Q[query_metric · rapports · assistant · PBIP]
```

## Capacités

| Capacité      | Fait                                                                          | Doc                                                                          |
| ------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `core`        | Configuration, jeton, droits, tenant, base, stockage, secrets, trace, erreurs | [socle](socle/README.md)                                                     |
| `tenants`     | Ouvrir, lire, effacer un tenant                                               | [socle](socle/README.md#tenant)                                              |
| `connections` | Créer, tester, découvrir, choisir les streams                                 | [extraction](extraction/README.md)                                           |
| `extract`     | Connecteurs, atterrissage Bronze, porte, colonnes sensibles                   | [extraction](extraction/README.md), [connecteurs](extraction/connecteurs.md) |
| `runs`        | File, worker, étapes, dépendances, planificateur, outbox, usage               | [runs](runs/README.md), [codes d'erreur](runs/erreurs.md)                    |
| `packs`       | Registre, détection, activation                                               | [packs](packs/README.md)                                                     |
| `build`       | Projet dbt jetable, exécution, export Silver, publication Gold                | [construction](construction/README.md)                                       |
| `semantic`    | Ossie, moteur maison, définitions, signature, `query_metric`                  | [sémantique](semantique/README.md)                                           |
| `assistant`   | Intention, outils, composition, évaluation                                    | [assistant](assistant/README.md)                                             |
| `exports`     | Données de rapport, PBIP                                                      | [exports](exports/README.md)                                                 |
| `status`      | Statut du tenant, lignage                                                     | [statut et lignage](statut-et-lignage/README.md)                             |
| `install`     | Rendu des gabarits d'installation                                             | [installation](../08-exploitation/installation.md)                           |

## Ce qui disparaît

Iceberg, Kafka, les événements SQLite, le Silver pandas, la couture SeaTunnel, OpenMetadata, la détection générique, les packs clients signés, la règle du MRR en Python, le Silver incrémental et la fusion du Gold, les réexports. Chaque retrait, sa raison et le moment de le revoir : [registre des simplifications](simplifications.md).
