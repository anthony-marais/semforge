# Semforge — schéma technique et méthodologique

Photographie au 28 décembre 2026, clarifiée le même jour. Ce fichier rassemble, en un seul schéma, l’architecture technique et la méthode de connaissance appliquées dans le dépôt. Le détail reste dans [`docs/v2/`](v2/README.md) et [`docs/structure-et-methodologie.md`](structure-et-methodologie.md).

Semforge se positionne comme une plateforme de **Domain-Driven Analytics Engineering** : comprendre le domaine, formaliser sa connaissance, rapprocher cette connaissance des données physiques, construire les modèles analytiques, publier un contrat sémantique vérifié, puis faire lire les mêmes définitions aux humains, aux outils BI et aux agents.

## Phrase produit

Semforge accueille une organisation, connecte ses sources, lit l’ontologie de domaine, mappe les concepts, construit un médaillon, et publie des modèles sémantiques Ossie signés. Les outils de reporting et les LLM lisent ces modèles. Un chiffre cité reste un chiffre signé.

## Légende des couleurs

Chaque couleur a un rôle. Les diagrammes Mermaid ci-dessous suivent cette légende.

| Couleur | Rôle                                             |
| ------- | ------------------------------------------------ |
| Bleu    | Control plane, consommation (dashboard, BI, LLM) |
| Cyan    | Data plane, médaillon dbt, Gold                  |
| Violet  | Ontologie et mapping                             |
| Orange  | Sources, Bronze, ingénierie                      |
| Jaune   | Portes humaines : activer, signer                |
| Vert    | Publié, signé, chiffre cité                      |
| Rose    | RAG documentaire                                 |
| Rouge   | Interdit                                         |
| Gris    | Git des définitions, chantier ultérieur          |

## Deux idées à tenir ensemble

**Architecture technique.** Deux plans, une seule porte. Le navigateur parle au control plane. Le control plane signe un JWT de 5 minutes et appelle le data plane. Les lignes client, les secrets, le Bronze et le Gold restent dans le plane.

**Méthode de connaissance.** La connaissance métier précède les tables. L’ontologie décrit le domaine. Le mapping rapproche les streams. Un humain active. dbt construit. La signature publie. `query_metric` lit.

Deux temporalités coexistent. Elles ne se contredisent pas.

**A. Conception de la connaissance** — avant de connaître le layout des sources.

```mermaid
flowchart LR
  domain["Domain Discovery"] --> onto["Ontology Engineering"]
  onto --> contracts["Data Contracts"]

  classDef gray fill:#4b5563,stroke:#374151,color:#fff
  classDef purple fill:#7c3aed,stroke:#6d28d9,color:#fff

  class domain gray
  class onto,contracts purple
```

**B. Intégration et matérialisation** — une fois les streams extraits. Dans l’atelier, l’écran lit l’ontologie juste après Sources, parce que le mapping a besoin du Bronze. Le modèle de connaissance, lui, est déjà posé.

```mermaid
flowchart LR
  src["Sources"] --> bronze["Bronze"]
  bronze --> map["Mapping Engine"]
  onto["Ontologie déjà posée"] --> map
  map --> act["Activer"]
  act --> canon["Modèle canonique"]
  canon --> dbt["dbt Silver / Gold"]
  dbt --> ossie["Ossie"]
  ossie --> sign["Signer"]
  sign --> qm["query_metric"]
  qm --> use["BI / LLM"]

  classDef orange fill:#c2410c,stroke:#9a3412,color:#fff
  classDef purple fill:#7c3aed,stroke:#6d28d9,color:#fff
  classDef yellow fill:#ca8a04,stroke:#a16207,color:#111
  classDef cyan fill:#0e7490,stroke:#155e75,color:#fff
  classDef green fill:#15803d,stroke:#166534,color:#fff
  classDef blue fill:#1d4ed8,stroke:#1e40af,color:#fff

  class src,bronze orange
  class onto,map purple
  class act,sign yellow
  class canon,dbt cyan
  class ossie,qm green
  class use blue
```

## Deux plans, une porte

```mermaid
flowchart TB
  browser["Navigateur"] --> control["Control plane<br/>TanStack Start :3000"]
  control --> ctrlDb["Postgres control :5434"]
  control -->|"JWT EdDSA 5 min"| plane["Data plane<br/>FastAPI :8080 + worker"]
  plane --> planeDb["Postgres plane :5432"]
  plane --> lake["Lac Bronze<br/>SeaweedFS :3900"]
  plane --> sources["Sources client"]

  classDef blue fill:#1d4ed8,stroke:#1e40af,color:#fff
  classDef cyan fill:#0e7490,stroke:#155e75,color:#fff
  classDef orange fill:#c2410c,stroke:#9a3412,color:#fff

  class browser,control,ctrlDb blue
  class plane,planeDb cyan
  class lake,sources orange
```

Le navigateur ne voit jamais le JWT plane ni `PLANE_API_KEY`. Le SaaS n’a pas d’accès S3 au lac. Le plane filtre toujours par le tenant du jeton (`t` + 11 caractères `[a-z0-9]`). Le SaaS filtre toujours par `organizationId`.

Le worker POST `/api/plane/events` avec une signature Ed25519. La file utilise `SKIP LOCKED`.

### Frontière

| Plan          | Possède                                                                                                   | Ne possède pas                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Control plane | Comptes, organisations, membres, routage vers le plane, notifications, audit, seuils, abonnements rapport | Lignes client, secrets de source, Bronze, Gold, Ossie brouillon, index RAG |
| Data plane    | Connexions et secrets, packs, liaisons, définitions, Bronze, Gold, identités, runs, index RAG             | Rôles d’organisation. Il reçoit `admin` / `editor` / `reader`              |

Tables control : `Organization` (`tenantId`, `dataPlaneId`), `Member`, `DataPlane`, `Notification`, `AuditEvent`, `PlaneEvent`, `MetricThresholdRule`, `ReportSubscription`.

### Rôles

| Organisation      | Jeton plane | Peut                                                            | Ne peut pas                        |
| ----------------- | ----------- | --------------------------------------------------------------- | ---------------------------------- |
| `owner` / `admin` | `admin`     | Signer, rollback, activer un pack, voir l’atelier               | Faire produire un chiffre par l’IA |
| `integrator`      | `editor`    | Connecter, lire l’ontologie, mapper, lier, builder le brouillon | Signer, publier le live            |
| `reader`          | `reader`    | Lire le signé, rapports, assistant                              | Sources, brouillon, atelier, SQL   |

Hors atelier, owner et admin signent avec 2FA. En atelier, la règle v1 reste jusqu’à une décision d’exploitation V2.

## Pile technique

| Couche         | Technologie                                 | Rôle                                                       |
| -------------- | ------------------------------------------- | ---------------------------------------------------------- |
| App            | TanStack Start, React 19, TypeScript strict | Écrans, auth, routage fichier                              |
| API app        | tRPC v11, Zod                               | Procédures typées. Le navigateur n’appelle jamais le plane |
| Comptes        | Better Auth                                 | Sessions, organisations, 2FA, passkeys                     |
| Base control   | PostgreSQL + Prisma 7                       | Users, orgs, membres, notifications, audit, seuils         |
| Passerelle     | `lib/plane/`                                | JWT EdDSA 5 min, `planeFor`, rôles plane                   |
| Data plane     | Python 3.12, FastAPI, uvicorn               | Extract, packs, build, Gold, `query_metric`                |
| Transformation | dbt Core + DuckDB                           | Seul calculateur : staging → intermediate → Gold           |
| Lac            | SeaweedFS (S3)                              | Bronze Parquet, uploads, artefacts de run                  |
| Gold           | PostgreSQL plane                            | Schémas `g_<tenant>__<domain>` live / draft / prev         |
| Sémantique     | Apache Ossie YAML                           | Contrat lu par `query_metric`, BI et LLM                   |
| Worker         | `plane-worker`                              | File `SKIP LOCKED`, runs, événements signés                |
| UI             | Tailwind 4, Shadcn / Base UI, Lucide        | Mode sombre par défaut                                     |

Le billing Semforge reste désactivé. Le site marketing est servi à `/`. Le dashboard reste derrière l’auth.

## Code par capacité

### Control plane

| Chemin                     | Rôle                                                         |
| -------------------------- | ------------------------------------------------------------ |
| `src/routes/`              | Pages fichier + API (`health`, `plane/events`, PDF, exports) |
| `components/semforge/`     | Écrans métier                                                |
| `trpc/routers/semforge.ts` | Passerelle unique vers le plane                              |
| `lib/auth/`                | Better Auth                                                  |
| `lib/plane/`               | JWT, `planeFor`, rôles                                       |
| `prisma/schema.prisma`     | Modèle control                                               |

Procédures : `publicProcedure`, `protectedProcedure`, `protectedAdminProcedure`, `protectedOrganizationProcedure`.

### Data plane

| Module                                          | Rôle                                       |
| ----------------------------------------------- | ------------------------------------------ |
| `app.py`                                        | API `/v1`                                  |
| `core.py`                                       | JWT, secrets, stockage, droits, événements |
| `connectors.py`                                 | Catalogue, contrat à 4 opérations          |
| `ontology.py` / `knowledge.py` / `discovery.py` | Ontologie, Domain Discovery et mapping     |
| `packs.py`                                      | Packs publiés, SQL SELECT-only             |
| `dbt_gold.py`                                   | Projet dbt jetable                         |
| `ossie.py` / `signature.py`                     | Contrat sémantique et publication          |
| `engine.py`                                     | `query_metric`, identité, assistant        |
| `rag.py`                                        | Documents, hors métrique                   |
| `worker.py`                                     | File de runs                               |
| `cli.py`                                        | migrate, purge                             |

Packs présents : `data-plane/packs/saas_revenue/{1.0.0,1.1.0}/`, `data-plane/packs/ops_health/1.0.0/`, `data-plane/packs/glossary.yaml`.

## Chaîne de connaissance

L’approche répandue part des sources, puis des tables, puis des indicateurs. Semforge pose d’abord le modèle de connaissance. Concevoir l’ontologie se fait avant de connaître les structures physiques. Mapper les sources exige le Bronze. Ces deux opérations restent distinctes.

| Temps       | Opération                 | Entrée                                    | Sortie                                               |
| ----------- | ------------------------- | ----------------------------------------- | ---------------------------------------------------- |
| Conception  | Domain Discovery          | Experts, processus, documentation, règles | Langage du domaine                                   |
| Conception  | Ontology Engineering      | Domaine                                   | Concepts, relations, hiérarchies, contraintes        |
| Conception  | Data Contracts            | Ontologie                                 | Attentes d’identifiant, de grain, de colonnes        |
| Intégration | Sources → Bronze          | Connecteurs                               | Copie fidèle, streams découverts                     |
| Intégration | Mapping Engine            | Ontologie + Bronze                        | Claims, packs candidats, brouillon Ossie de datasets |
| Intégration | Rétention humaine         | Claims validés                            | Modèle tenant et liaisons                            |
| Intégration | Modèle canonique puis dbt | Bindings, pack                            | Silver, Gold                                         |
| Publication | Ossie + signature         | Gold, paramètres                          | Contrat sémantique publié                            |

```mermaid
flowchart TB
  d1["1. Domaine métier<br/>Experts, documentation, processus, règles"]
  d2["2. Ontologie métier<br/>Concepts, relations, hiérarchies, contraintes, glossaire"]
  d3["3. Data Engineering<br/>Ingestion, mapping, transformation, qualité"]
  d4["4. Data Modeling<br/>Canonique, faits, dimensions, data marts"]
  d5["5. Semantic Layer<br/>Métriques, dimensions, règles de calcul"]
  d6["6. Consommation<br/>BI, API, dashboard, assistant, lecture citée"]
  d1 --> d2 --> d3 --> d4 --> d5 --> d6

  classDef gray fill:#4b5563,stroke:#374151,color:#fff
  classDef purple fill:#7c3aed,stroke:#6d28d9,color:#fff
  classDef orange fill:#c2410c,stroke:#9a3412,color:#fff
  classDef cyan fill:#0e7490,stroke:#155e75,color:#fff
  classDef green fill:#15803d,stroke:#166534,color:#fff
  classDef blue fill:#1d4ed8,stroke:#1e40af,color:#fff

  class d1 gray
  class d2 purple
  class d3 orange
  class d4 cyan
  class d5 green
  class d6 blue
```

Chaîne retenue : **Domain → Ontology → Data Contracts → Data Engineering → Data Models → Semantic Layer.**

### Quatre objets, quatre questions

Deux noms se ressemblent. Ils restent distincts.

| Objet                                 | Question                                                                | Dans Semforge                                                  |
| ------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| Canonical Knowledge Model = ontologie | Qu’est-ce qu’un client ? Comment se rapporte-t-il aux autres concepts ? | `ontology.yaml` par pack, glossaire d’entreprise               |
| Mapping                               | Quelles sources portent ce concept, avec quel degré de certitude ?      | Claims après Bronze                                            |
| Modèle canonique dimensionnel         | Comment représenter clients et commandes pour le calcul ?               | `canonical.yaml` nommé : `dim_account`, faits. dbt matérialise |
| Semantic Layer                        | Comment calculer le chiffre et l’exposer ?                              | Ossie signé, `query_metric`                                    |

Le modèle canonique n’est pas une couche physique obligatoire. Il traduit les concepts métier en objets de calcul. Le contrat vivant est celui du tenant, compilé à la rétention. Un `canonical.yaml` livré reste un exemple de forme. dbt le matérialise ensuite dans Silver et Gold. Voir [ADR V2-18](v2/02-architecture/decisions/adr-v2-18-modele-canonique.md) et [ADR V2-19](v2/02-architecture/decisions/adr-v2-19-domaine-tenant.md).

L’ontologie peut nommer `Revenue`. Elle ne décide pas seule si le CA est HT, TTC, net des remises, ou reconnu à la livraison. Ces choix vivent dans les paramètres du pack et dans Ossie, puis sont signés. L’ontologie n’engendre pas Ossie toute seule.

### Exemple `Account` dans `saas_revenue`

| Étape            | Contenu                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Ontologie        | Un compte souscrit. Identifiant, nom, plan. Il porte un abonnement.                                                                   |
| Mapping          | `public.accounts`, `stripe.customer`, `hubspot.companies` peuvent porter ce concept. Les identifiants ne sont pas fusionnés d’office. |
| Identité         | `same` / `narrower` / `unresolved` entre compte applicatif, client Stripe et société HubSpot.                                         |
| Modèle canonique | `dim_account` : `account_id`, `name`, `plan`.                                                                                         |
| Semantic Layer   | Dimensions `plan`, `account_name`. Métriques `mrr`, `arr`, `paying_accounts`.                                                         |

```plaintext
Ontologie
  └── Account
       ├── account_id
       ├── name
       └── plan

Modèle canonique
  └── dim_account
       ├── account_id
       ├── name
       └── plan

Semantic Layer
  └── mrr
       ├── metric
       ├── dimensions
       └── règles signées
```

### Moteurs

| Moteur            | Job                                | Entrée                    | Sortie                                   |
| ----------------- | ---------------------------------- | ------------------------- | ---------------------------------------- |
| Ontology Engine   | Poser le modèle de connaissance    | Domaine, pack             | Concepts, relations, glossaire, contrat  |
| Domain Discovery  | Proposer domaines depuis la source | Catalogue discover        | Packs connus, domaines candidats         |
| Mapping Engine    | Relier concepts et sources         | Ontologie + catalogue     | Claims, packs candidats, brouillon Ossie |
| dbt               | Construire le médaillon            | Bronze, pack activé       | Silver, Gold                             |
| Ossie + signature | Définir et publier le contrat      | Gold, paramètres          | Modèle signé                             |
| `query_metric`    | Lire un chiffre cité               | Ossie signé, Gold         | Montant + citation                       |
| RAG               | Retrouver des documents            | Sources documentaires     | Extraits cités, aucun montant            |
| Git, plus tard    | Mémoriser les définitions          | Snapshot signé, brouillon | Tag, SHA, dérive. Aucun chiffre          |

Aucun moteur ne publie un chiffre. La signature publie. `query_metric` lit. Le proposeur actuel n’est plus l’ontologie : c’est le Mapping Engine. Il propose des liaisons. Il n’active rien.

### Mapping Engine, état actuel et cible

`discovery.py` propose des domaines candidats depuis le catalogue source. `ontology.py` profile les colonnes `discover`, rapproche streams et concepts via `source_hints`, et émet des claims avec `status`, `evidence`, `provenance` et `confidence` entière. Setup · Ontology · Mapping montre pourquoi chaque claim est proposé. Un humain retient. Le plane compile le modèle tenant. Un mapping n’active rien. Bronze vient ensuite, pour construire.

Les claims `correspondence` portent `same` / `narrower` / `unresolved`. Une société CRM n’est pas le compte. `same` n’apparaît qu’après une décision d’identité déjà tenue. Les streams restent distincts. La validation humaine d’un claim de mapping, hors registre d’identité, reste à écrire.

Trois niveaux de correspondance, déjà tenus pour l’identité, étendus au mapping :

| Niveau       | Sens                                                     | Exemple                                                                             |
| ------------ | -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `same`       | Équivalence confirmée                                    | Deux identifiants désignent la même entité, après validation                        |
| `narrower`   | Le concept source est un sous-ensemble du concept métier | Une société CRM n’est pas automatiquement le compte payeur                          |
| `unresolved` | Correspondance incertaine                                | `stripe.customer_id`, `hubspot.company_id` et `postgres.client_ref` restent séparés |

Le Mapping Engine ne conclut pas que trois identifiants désignent la même personne ou organisation. L’identité (`same` / `narrower` / `unresolved`) vit dans le registre du plane et se lit sur les claims de mapping. Jamais de fusion silencieuse.

### Versioning de l’ontologie

`ontology.yaml` est versionné avec le pack. L’Ontology Engine valide le schéma formel et identifie chaque domaine par `version` et `ontology_hash`. Le blast radius d’ontologie liste les objets touchés par un changement de version. Check lit cette liste avant signature. Le `content_hash` et la signature portent pack, liaisons, paramètres et métadonnées Ossie.

Une modification de concept peut toucher mappings, Data Contracts, modèles dbt, métriques et contexte des agents. Le blast radius d’ontologie doit être lisible avant activation.

### DDD, Data Mesh, contrats, glossaire

- **DDD.** Un pack est un bounded context. `saas_revenue` et `ops_health` restent deux langages. Un `Customer` Sales n’est pas le `Customer` Finance.
- **Data Mesh.** Un domaine possède ontologie, contrat, médaillon et Ossie signé.
- **Data Contracts.** Entre l’ontologie et les pipelines : attentes d’identifiant, de grain, de colonnes. Le pack déclare ces attentes dans `inputs`. L’ontologie `saas_revenue` déclare déjà un `data_contract`.
- **Glossaire transversal.** Un terme partagé se déclare dans le glossaire d’entreprise et dans `correspondences`. Le glossaire ne fusionne pas les domaines.

| Domaine | Concept  | Terme d’entreprise possible |
| ------- | -------- | --------------------------- |
| Sales   | Customer | Client                      |
| Finance | Customer | Client                      |
| Support | Customer | Client                      |

Ces trois concepts peuvent correspondre au terme global « Client ». Le client commercial, le débiteur comptable et le demandeur d’assistance restent trois entités tant qu’une correspondance n’est pas déclarée. `glossary.yaml` est encore mince : `organization`, `domain`, `account`, `metric`.

## Médaillon dbt

```mermaid
flowchart LR
  src["Sources"] --> bronze["Bronze Parquet"]
  bronze --> silver["Silver dbt"]
  silver --> gold["Gold étoile"]
  gold --> ossie["Ossie YAML"]
  ossie --> sign["Signature"]
  sign --> live["Gold live"]

  classDef orange fill:#c2410c,stroke:#9a3412,color:#fff
  classDef cyan fill:#0e7490,stroke:#155e75,color:#fff
  classDef green fill:#15803d,stroke:#166534,color:#fff
  classDef yellow fill:#ca8a04,stroke:#a16207,color:#111

  class src,bronze orange
  class silver,gold cyan
  class ossie,live green
  class sign yellow
```

| Couche | Contenu                                                       | Moteur               |
| ------ | ------------------------------------------------------------- | -------------------- |
| Bronze | Copie fidèle Parquet, ajout seul. Colonnes sensibles hachées. | Extract              |
| Silver | Tables métier nettoyées, liées, testées.                      | dbt                  |
| Gold   | Schéma étoile de lecture. Reconstruit en entier.              | dbt puis publication |

dbt est le seul calculateur. DuckDB lit le Bronze pendant le build. Les tests bloquent avant publication. Le Gold écrit `__next`, puis bascule. Cible `draft` : schéma `__draft`. Cible `live` : seulement après signature, et seulement si la version signée n’a pas changé. Un refresh reconstruit. Il ne publie pas.

Le RAG n’est pas une couche du médaillon tabulaire. Il s’ajoute quand une source documentaire est activée.

### Schémas Gold

| Schéma                 | Rôle                                       |
| ---------------------- | ------------------------------------------ |
| `g_<tenant>__<domain>` | Live signé, lu par `query_metric` et BI    |
| `…__draft`             | Brouillon de travail, invisible au lecteur |
| `…__next`              | Build en cours, avant bascule              |
| `…__prev`              | Cran précédent, pour rollback              |

Signer publie le brouillon vérifié. Rollback échange live et prev.

## Parcours atelier

```mermaid
flowchart LR
  prop["Moteur propose"] --> act["Humain active"]
  act --> build["Intégrateur build"]
  build --> check["Check brouillon"]
  check --> sign["Owner signe"]
  sign --> read["Lecteur lit"]

  classDef purple fill:#7c3aed,stroke:#6d28d9,color:#fff
  classDef yellow fill:#ca8a04,stroke:#a16207,color:#111
  classDef cyan fill:#0e7490,stroke:#155e75,color:#fff
  classDef orange fill:#c2410c,stroke:#9a3412,color:#fff
  classDef green fill:#15803d,stroke:#166534,color:#fff

  class prop purple
  class act,sign yellow
  class build cyan
  class check orange
  class read green
```

| #   | Étape                          | Qui           | Effet                                             |
| --- | ------------------------------ | ------------- | ------------------------------------------------- |
| 1   | Ouvrir le tenant               | Organisation  | Isolation                                         |
| 2   | Sources : Test, Discover, Load | Intégrateur+  | Secrets dans le plane, Bronze                     |
| 3   | Lire l’ontologie, mapper       | Intégrateur+  | Claims, packs candidats. Rien d’activé seul       |
| 4   | Install d’un pack              | Humain        | Domaine activé, brouillon ouvert. Live inchangé   |
| 5   | Bind : streams et paramètres   | Intégrateur+  | Liaisons `connexion · stream`                     |
| 6   | Médaillon dbt                  | Plane         | Bronze → Silver → Gold. RAG si documents          |
| 7   | Atelier dbt                    | Intégrateur+  | DAG, run, impact, preview. Pack publié verrouillé |
| 8   | Check                          | Intégrateur+  | Brouillon vs live, identités, blast radius        |
| 9   | Sign                           | Owner / admin | Fige la définition, publie le lot                 |
| 10  | Usages                         | Lecteur+      | Dashboard, rapports, BI, assistant. Montant cité  |

Le lecteur voit les lectures signées, les rapports et l’assistant. Il ne voit ni Sources, ni ontologie en brouillon, ni atelier, ni SQL.

## Connecteurs

Un connecteur entre dans `GET /v1/connectors` seulement s’il tient `test`, `discover`, `extract`, `preview`, chiffre ses secrets dans le plane, hache les colonnes sensibles, et refuse un hôte interdit. Extract copie vers Bronze. Aucune lecture live des sources pour un chiffre. Un connecteur documentaire alimente le RAG, jamais `query_metric`.

| Famille   | Ids                              | Rôle                                   |
| --------- | -------------------------------- | -------------------------------------- |
| Bases     | `postgres`, `mysql`, `sqlserver` | Tables applicatives                    |
| SaaS      | `stripe`, `hubspot`              | Facturation, identité CRM              |
| Fichiers  | `csv`, `excel`, `parquet`, `s3`  | Streams tabulaires                     |
| Documents | `documents`                      | Entrée RAG, jamais une métrique        |
| Générique | `jdbc`, `rest`                   | Porte sans tuile nommée. JDBC sans JVM |

Snowflake, BigQuery, Salesforce et Oracle restent hors de cette ouverture.

## Packs présents

| Pack           | Version | Preuve                                                     |
| -------------- | ------- | ---------------------------------------------------------- |
| `saas_revenue` | 1.0.0   | Oracle recette : mars 2025 = 16 536,41 €, citation `mrr@1` |
| `saas_revenue` | 1.1.0   | Ajoute mouvements, NRR/GRR, entrée `crm_company`           |
| `ops_health`   | 1.0.0   | Second domaine : `event_count` cité                        |

`saas_revenue` reste le pack de preuve. Il n’est plus le plafond du produit. Un tenant signé reste sur sa `pack_version` jusqu’à une nouvelle signature.

Six paramètres signés du pack revenus : annuel, remise, essai, pause, impayé, change.

## Lecture : deux sorties, un Gold

Les LLM et les outils de reporting lisent le même modèle sémantique signé. Le reporting n’a pas besoin du LLM. Le LLM n’a pas besoin de recalculer le pack. Le RAG répond sur des documents. Il ne remplace pas une métrique.

```mermaid
flowchart TB
  ask["Question"] --> llm["LLM classe l'intention"]
  llm --> ossie["Ossie signé"]
  ossie --> qm["query_metric"]
  qm --> gold["Gold live"]
  gold --> cite["Montant cité<br/>version, lot, fraîcheur, qualité"]
  llm --> rag["RAG extraits"]
  rag --> doc["Réponse document<br/>aucun montant"]

  classDef blue fill:#1d4ed8,stroke:#1e40af,color:#fff
  classDef green fill:#15803d,stroke:#166534,color:#fff
  classDef cyan fill:#0e7490,stroke:#155e75,color:#fff
  classDef pink fill:#be185d,stroke:#9d174d,color:#fff

  class ask,llm blue
  class ossie,qm,cite green
  class gold cyan
  class rag,doc pink
```

### Chemin d’un chiffre

1. Le LLM ou le dashboard demande une métrique et une période.
2. `query_metric` lit l’Ossie signé.
3. Le SQL s’exécute sur le Gold publié.
4. La réponse cite version, lot, fraîcheur, qualité.

`explain` et `reconcile` appellent `query_metric`. Les montants UI passent par `MetricFigure`.

### Chemin d’un document

1. La source est textuelle.
2. Le RAG indexe dans le tenant.
3. Le LLM reçoit des extraits cités.
4. Aucun montant ne sort de cette voie.

### Ossie, contrat signé

Datasets, champs, métriques, dimensions, relations, `ai_context` (instructions, synonymes). Extension Semforge : `format`, `unit`, `time_dimension`, `time_aggregation`.

Le `content_hash` porte pack, liaisons, paramètres, métadonnées Ossie. Diff sémantique et blast radius avant signature. Rollback d’un cran.

### Consommateurs

| Usage                      | Lit                                  | Ne fait pas                       |
| -------------------------- | ------------------------------------ | --------------------------------- |
| Dashboard / PDF / Power BI | Gold signé via Ossie ou vues du pack | Recalculer le pack                |
| Assistant                  | Catalogue Ossie, puis `query_metric` | Text-to-SQL, montant inventé      |
| Explain / reconcile        | `query_metric`                       | Autre porte de lecture            |
| RAG                        | Documents acceptés du tenant         | Produire un montant               |
| Atelier                    | Brouillon `SELECT` / `WITH`          | Publier, répondre un montant live |

Le LLM voit le catalogue Ossie signé. Il choisit métrique, dimensions, période. Le code compose la réponse. Mode règles en repli si `ASSISTANT_MODEL_URL` est absent.

## Git, chantier ultérieur

Aujourd’hui le versioning reste interne : `plane.definitions`, `content_hash`, brouillon, signature, rollback d’un cran.

Plus tard, Git mémorisera les définitions. Un merge, un push ou une revue Git ne publiera pas le live. Seule la signature publie. Tag prévu : `{domain}/v{n}` avec le même `content_hash`. Les secrets Git restent dans le plane. Le SaaS ne stocke ni token Git ni fichiers de définition.

## Méthode de construction

Quatre règles stables.

1. **Invariants d’abord.** Deux plans, une porte. Aucune ligne client ni secret dans le SaaS. Un chiffre sort de `query_metric`. L’IA classe une intention ; le code compose la réponse.
2. **Juges d’abord.** L’oracle recette est calculé hors pipeline (`generate.py`, `expected_mrr.json`). `make recette` charge, construit, signe, lit, et fait tourner les juges.
3. **Tranches fermées par une preuve.** Chaque livrable a une preuve écran ou recette. T1–T9 livrées. T10–T16 ferment lectures, BI, docs, CI, catalogue, ontologie visuelle et ontologie de domaine.
4. **Décisions écrites.** ADR v1 pour le socle. ADR V2-01 à V2-12 pour la plateforme horizontale, l’ontologie, Ossie, dbt, le LLM, le RAG, l’atelier et Git.

L’ontologie propose. L’humain active. La signature publie. Un refresh ou un planning reconstruit. Il ne publie pas le live sans nouvelle signature.

## Invariants

### Conservés de la v1

1. Deux plans, deux bases Postgres, une porte : la passerelle du control plane.
2. Le SaaS ne stocke ni ligne client ni secret de source.
3. Un chiffre sort de `query_metric` sur le Gold. Aucun autre chemin.
4. L’IA ne produit jamais un chiffre. Elle classe une intention ; le code compose la réponse.
5. Les règles métier vivent dans le SQL du pack et les paramètres signés.
6. Le Gold se reconstruit en entier, puis bascule de schéma. Signer = publier le brouillon vérifié.
7. Un identifiant de tenant immuable (`t` + 11 caractères `[a-z0-9]`).
8. Le plane filtre toujours par le tenant du jeton. Le SaaS filtre toujours par l’organisation.
9. Aucun écran n’affiche un montant sans `MetricFigure` et citation.
10. L’éclat visuel signe un mot, la barre signature, ou le point de surtitre. Jamais un bouton ni un fond.

### Ajoutés en V2

11. Après connexion des sources, l’ontologie de domaine se lit et le mapping propose. L’humain active. La signature publie.
12. Un chiffre destiné à un LLM ou à un rapport sort du modèle Ossie signé, lu sur le Gold.
13. Le RAG répond sur des documents. Il ne remplace pas une métrique.
14. Un connecteur entre dans le catalogue seulement s’il tient le contrat à quatre opérations.
15. L’ontologie décrit le domaine. Après Discover, Domain Discovery propose, puis le mapping décrit les streams contre cette ontologie.
16. Le LLM ne voit que le modèle signé : datasets, métriques, dimensions. Jamais le Bronze brut comme source de chiffre.
17. Un refresh ou un planning reconstruit. Il ne publie pas le live sans nouvelle signature.
18. dbt est le seul calculateur du médaillon. Plus de chemin Python parallèle.
19. `saas_revenue` reste le pack de preuve. Il n’est plus le plafond du produit.
20. On s’inspire des projets externes. On n’embarque pas leur code sans ADR d’intégration.
21. Ontologie, modèle dimensionnel et Semantic Layer restent trois modèles distincts. L’ontologie n’engendre pas Ossie toute seule.
22. Chaque pack porte une ontologie de bounded context. Un glossaire d’entreprise ne fusionne pas les domaines.
23. Quand une organisation relie un provider Git, Git mémorise les définitions. Un merge, un push ou une revue Git ne publie pas le live. Seule la signature publie.

## Veille : concepts repris, code non embarqué

| Référence            | Place                                       | Hors place                          |
| -------------------- | ------------------------------------------- | ----------------------------------- |
| NVIDIA Auto Ontology | Mapping après connexion                     | Ontologie métier, moteur de chiffre |
| OGDA                 | Proposeur, vérificateur, export Ossie       | Agent `ask` qui calcule             |
| nano-ontology        | Règles hors prompt, jeton, audit            | Ontologie Gold / métriques          |
| open-ontologies      | Citations RAG, contradictions, blast radius | OWL/RDF comme Gold                  |
| Cube                 | Vues, catalogue agent, politique            | Runtime sémantique à côté d’Ossie   |
| wickd                | Référence d’atelier dbt                     | Dépendance, MetricFlow, terminal    |
| SereneDB             | Lecture Gold et RAG, après Ossie            | Catalogue plane, zero-ETL sources   |

Postgres Gold reste le moteur de publication. SereneDB s’évalue ensuite comme moteur de lecture et de RAG. Le catalogue plane reste sur Postgres.

## État du dépôt

| Brique                        | Dans le dépôt                                                                               | Reste                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Auth, org, tenant, deux plans | Présent                                                                                     | Réutilisable                                                |
| 12 connecteurs                | Catalogue ouvert par familles                                                               | BigQuery, Snowflake, Salesforce, Oracle                     |
| Ontologie                     | `ontology.yaml` validé, `ontology_hash`, blast radius, glossaire, Setup · Ontology et Check | Édition tenant hors pack livré                              |
| Domain Discovery              | Packs livrés et domaines candidats depuis le catalogue source, Setup · Ontology             | Création automatique d’un pack depuis un domaine candidat   |
| Mapping                       | Claims avec provenance, confiance et correspondances `same` / `narrower` / `unresolved`     | Validation humaine d’un claim hors registre d’identité      |
| Identité                      | Registre `same` / `narrower` / `unresolved`, lu par le mapping                              | La décision reste sur Domaines                              |
| Glossaire                     | Termes minces, correspondances                                                              | Référentiel transversal plus riche, sans fusion de domaines |
| Modèle canonique              | Présent dans dbt (`dim_account`, faits)                                                     | Le nommer comme objet entre mapping et Ossie                |
| Packs                         | `saas_revenue`, `ops_health`                                                                | Second pack métier réel en production client                |
| Médaillon dbt                 | Bronze, Silver, Gold ; dbt seul calculateur                                                 | —                                                           |
| Ossie Gold                    | Fichiers pack, `query_metric`, hash, PBIP                                                   | —                                                           |
| Signature                     | Refresh et planning ne publient pas sans signature                                          | —                                                           |
| LLM                           | Catalogue Ossie, `query_metric`, citation                                                   | Mode règles en repli                                        |
| RAG                           | Documents, extraits cités, hors montants                                                    | —                                                           |
| Reporting BI                  | PDF, PBIP compilé depuis Ossie                                                              | Power BI Desktop hors Linux                                 |
| Lecture Gold                  | Postgres. Spike SereneDB rejoue l’oracle                                                    | SereneDB produit après ADR                                  |
| Git des définitions           | Absent. Versions internes seulement                                                         | Chantier 17, construction ultérieure                        |

## Hors produit

| Interdit                                                  | Pourquoi                                            |
| --------------------------------------------------------- | --------------------------------------------------- |
| SQL libre du lecteur sur les sources                      | Contourne Bronze, pack et signature                 |
| Zero-ETL live                                             | Un chiffre doit venir du Gold publié                |
| IA qui produit un montant                                 | Le code lit. Le modèle choisit                      |
| Text-to-SQL sur Bronze                                    | Le LLM ne voit que le modèle signé                  |
| Montant RAG                                               | Le RAG répond sur des documents                     |
| Fusion silencieuse d’identités                            | `same` / `narrower` / `unresolved` restent visibles |
| OWL/RDF comme Gold                                        | Le Gold est un schéma étoile publié                 |
| LTV, CAC non signés                                       | Un pack doit les définir et les signer              |
| Facturation Semforge                                      | Hors promesse data tant que billing est hors scope  |
| Terminal, client Git, `profiles.yml` libre dans l’atelier | L’atelier n’est pas un IDE libre                    |

## Plan d’intégration des modifications

Toute nouvelle modification suit la méthode déjà tenue : invariants d’abord, juges d’abord, une tranche fermée par une preuve, décision écrite si l’architecture bouge. L’oracle `saas_revenue` reste mars 2025 = 16 536,41 €. Un refresh ne publie pas. La signature publie.

### Règle d’entrée d’une modification

1. Nommer l’invariant touché. Si un invariant doit changer, écrire d’abord l’ADR.
2. Dire si la modification appartient à la conception de la connaissance, à l’intégration, ou à la publication.
3. Lister le blast radius : ontologie, mapping, contrat, dbt, Ossie, identité, RAG, écrans, recette.
4. Livrer une preuve : recette, écran, ou test d’attaque. `saas_revenue` reste le juge.
5. Mettre à jour ce schéma et la page V2 concernée dans la même tranche.

Hors de ce plan tant qu’une décision n’est pas écrite : migration du Gold hors Postgres, cluster SereneDB, intégration binaire d’un projet de veille, SQL libre lecteur, facturation Semforge, génération automatique d’Ossie depuis la seule ontologie.

### Tranches proposées

Les rangs 0 à 16 sont livrés. Le rang 17, versioning Git des définitions, reste un chantier ultérieur déjà décidé. Les rangs ci-dessous sont une proposition d’intégration. Ils ne sont pas encore des ADR.

| Rang | Chantier                                                          | Pourquoi d’abord                                                              | Preuve                                                                                        |
| ---- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 18   | Clarifier les deux temporalités dans les docs V2                  | Le schéma et la chaîne de connaissance doivent dire la même chose             | Livré dans cette clarification : conception et mapping sont séparés                           |
| 19   | Ontology Engine                                                   | Schéma formel, bounded contexts, contraintes, version, validation             | Livré : ontologie invalide refusée ; domaine, version et hash identifiables                   |
| 20   | Blast radius d’ontologie                                          | Une modification de concept touche mappings, contrats, dbt, métriques, agents | Livré : Check liste les objets touchés ; le live ne bouge pas                                 |
| 21   | Mapping Engine explicable                                         | Claims avec provenance, confiance, preuve Bronze                              | Livré : chaque claim montre pourquoi il est proposé ; rien n’est activé seul                  |
| 22   | Correspondances `same` / `narrower` / `unresolved` sur le mapping | Trois identifiants de sources ne fusionnent pas d’office                      | Livré : société CRM ≠ compte ; streams distincts ; rien n’est activé                          |
| 23   | Modèle canonique nommé                                            | Traduction opérationnelle entre mapping et dbt                                | Livré : `saas_revenue` montre ontologie → mapping → `dim_account` → Ossie ; rien n’est publié |
| 24   | Glossaire transversal                                             | Terme d’entreprise sans fusion de bounded contexts                            | Une correspondance `account` ↔ terme « Client » ne fusionne pas `ops_health`                  |
| 25   | Semantic Generation assistée                                      | Brouillon Ossie depuis modèle canonique et règles déjà signées                | Le brouillon ne contient aucun montant ; HT/TTC restent dans les paramètres signés            |
| 17   | Versioning Git des définitions                                    | Après signature, atelier et moteurs de connaissance stables                   | Tag `{domain}/v{n}` = même `content_hash` ; un merge Git ne publie pas                        |

Ordre de R&D retenu : Ontology Engine, puis Mapping Engine, puis Semantic Generation. Git reste après, pour mémoriser des définitions déjà gouvernées.

### Ce que chaque tranche ne fait pas

- L’Ontology Engine n’édite pas le live signé.
- Le Mapping Engine n’active pas un pack et ne calcule pas un chiffre.
- La Semantic Generation n’invente pas les règles de gestion. Elle propose un brouillon. Un humain active. La signature publie.
- Le glossaire ne crée pas une ontologie globale unique.

## Exploitation locale

```bash
make up              # Postgres, lac, plane-api, worker
npm run dev          # app :3000
make recette         # oracle + juges
npm run lint
npm run typecheck
```

Santé : `GET /api/health` (app), `GET /healthz` (plane). Après un changement Python du plane : redémarrer `plane-api`, puis relancer la recette.

## Sources

- [`docs/v2/README.md`](v2/README.md)
- [`docs/v2/02-architecture/vue-d-ensemble.md`](v2/02-architecture/vue-d-ensemble.md)
- [`docs/v2/02-architecture/chaine-de-connaissance.md`](v2/02-architecture/chaine-de-connaissance.md)
- [`docs/v2/02-architecture/moteurs.md`](v2/02-architecture/moteurs.md)
- [`docs/v2/00-cadrage/invariants.md`](v2/00-cadrage/invariants.md)
- [`docs/v2/00-cadrage/glossaire.md`](v2/00-cadrage/glossaire.md)
- [`docs/v2/01-produit/parcours.md`](v2/01-produit/parcours.md)
- [`docs/v2/03-couches/`](v2/03-couches/README.md)
- [`docs/v2/05-ecart/README.md`](v2/05-ecart/README.md)
- [`docs/v2/06-plan/README.md`](v2/06-plan/README.md)
- [`docs/v2/03-couches/ontologie.md`](v2/03-couches/ontologie.md)
- [`docs/03-data-plane/identite.md`](03-data-plane/identite.md)
- [`docs/structure-et-methodologie.md`](structure-et-methodologie.md)
- `data-plane/src/data_plane/connectors.py`
- `data-plane/packs/`
