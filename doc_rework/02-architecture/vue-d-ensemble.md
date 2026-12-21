# Vue d'ensemble

Deux plans, deux bases, une porte. Le control plane sert les personnes ; le data plane sert les données. Ils ne partagent ni base ni fichier : ils se parlent par une API versionnée et par des événements.

## Conteneurs

```mermaid
flowchart LR
  U[Navigateur]
  subgraph CP[Control plane — SaaS, UE]
    W[app Next.js<br/>tRPC · Better Auth]
    DBC[(Postgres control)]
  end
  subgraph DP[Data plane — hébergé UE, plus tard site client]
    API[plane-api<br/>FastAPI]
    WK[plane-worker<br/>file · planificateur · outbox]
    DBP[(Postgres plane<br/>schéma plane + Gold g_*)]
    S3[(SeaweedFS S3<br/>bucket lake)]
    LLM[Modèle local<br/>API compatible OpenAI]
  end
  SRC[(Sources<br/>Postgres app · Stripe · CSV)]
  PBI[Power BI Desktop]
  U --> W
  W --> DBC
  W -- "HTTPS + JWT EdDSA 5 min" --> API
  API --> DBP
  API --> S3
  API --> LLM
  WK --> DBP
  WK --> S3
  WK --> SRC
  WK -- "événements signés" --> W
  PBI -- "rôle lecture du tenant" --> DBP
```

Quatre processus à exploiter : l'app, `plane-api`, `plane-worker`, et le modèle local. Deux bases Postgres, un bucket S3. DuckDB n'est pas un service : c'est une bibliothèque, un fichier jetable par build.

## Les quatre flux

| Flux      | Sens                 | Comment                                                                    | Exemple                                       |
| --------- | -------------------- | -------------------------------------------------------------------------- | --------------------------------------------- |
| Commande  | Control → data       | Appel HTTPS avec jeton, réponse immédiate ; le travail long devient un run | Créer une connexion, lancer un build, signer  |
| Données   | Sources → data plane | Le worker lit la source, écrit le Bronze, construit le Gold                | Chargement de Stripe, build de `saas_revenue` |
| Lecture   | Control → data       | `query_metric` ou les données d'un rapport, réponse synchrone              | KPI du MRR, réponse de l'assistant            |
| Événement | Data → control       | Webhook sortant signé, livré depuis une outbox avec reprises               | `run.failed`, `definition.signed`             |

Le sens des flux respecte le site client futur : le plane n'a besoin d'aucune connexion entrante autre que les commandes, et celles-ci pourront passer par un canal sortant ([placements](placements.md)).

## Qui possède quoi

| Donnée                                                        | Propriétaire        | Où                                                  |
| ------------------------------------------------------------- | ------------------- | --------------------------------------------------- |
| Utilisateurs, sessions, passkeys, 2FA                         | Control             | Postgres control                                    |
| Organisations, membres, invitations, rôles                    | Control             | Postgres control                                    |
| Tenant de l'organisation, plane qui la sert                   | Control             | `Organization.tenantId`, `Organization.dataPlaneId` |
| Notifications, préférences, audit des actions                 | Control             | Postgres control                                    |
| Connexions, secrets chiffrés, streams choisis                 | Data                | `plane.connections`, `plane.streams`                |
| Bronze, Silver, rejets, artefacts de build                    | Data                | Bucket `lake`, préfixe du tenant                    |
| Activations, liaisons, planifications                         | Data                | `plane.activations`, `plane.schedules`              |
| Définitions, signatures                                       | Data                | `plane.definitions`                                 |
| Gold                                                          | Data                | Schémas `g_<tenant>__<domain>`                      |
| Runs, journaux de run, usage                                  | Data                | `plane.runs`, `plane.run_logs`, `plane.run_usage`   |
| Packs : modèles, métriques, rapports, signatures de détection | Data (dans l'image) | `data-plane/packs/`                                 |

Règle : une donnée a un propriétaire. L'autre plan la demande par l'API au moment où il en a besoin ; il n'en garde pas de copie.

## Ce que chaque plan ne fait pas

| Le control plane ne…                 | Le data plane ne…                                        |
| ------------------------------------ | -------------------------------------------------------- |
| stocke aucune ligne de donnée client | gère aucun compte utilisateur, aucun mot de passe humain |
| stocke aucun secret de source        | envoie aucun courriel                                    |
| calcule aucun chiffre                | rend aucune page                                         |
| lit aucun fichier du lac             | accepte aucun appel sans jeton (sauf `GET /healthz`)     |
