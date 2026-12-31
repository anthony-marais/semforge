# Versioning Git

**Statut : décidé, construction ultérieure.** Voir [ADR V2-12](../02-architecture/decisions/adr-v2-12-versioning-git.md). Rien de cette couche n’est dans le dépôt aujourd’hui. Le versioning actuel reste interne : `plane.definitions`, `content_hash`, brouillon, signature, rollback d’un cran.

Git devient la mémoire des définitions d’une organisation. Semforge reste l’autorité de publication. L’atelier reste le poste d’édition. Semforge n’ouvre ni terminal, ni client Git, ni `profiles.yml` libre.

## Principe

Un merge, un push ou un webhook n’écrit jamais le live. Seule la signature publie, après build du brouillon et contrôle du `content_hash`.

Hors Git : secrets de source, Bronze, Gold, index RAG, identifiants BI, journaux de run.

## Dépôt

Un dépôt par organisation. Un dossier par domaine.

```text
semforge.yaml
glossary.yaml
correspondences.yaml
domains/{domain}/
  ontology.yaml
  mapping.yaml
  pack.yaml
  bindings.yaml
  parameters.yaml
  models/staging/*.sql
  models/intermediate/*.sql
  models/gold/*.sql
  metrics/{id}.ossie.yaml
```

`semforge.yaml` porte l’identifiant de tenant, la liste des domaines et la version du format. Le `content_hash` Semforge se calcule sur ce contenu canonique, puis se stocke à côté du SHA Git.

Les droits d’écriture Git se règlent par chemin. Semforge continue de signer par domaine.

## Connexion

L’owner ou l’admin relie un provider au niveau organisation. Le secret est chiffré AES-256-GCM dans le plane, jamais renvoyé au navigateur. Le control plane ne stocke ni le token ni les fichiers.

| Provider                             | Lot      | Auth                                                    |
| ------------------------------------ | -------- | ------------------------------------------------------- |
| GitHub                               | 1        | GitHub App installée sur l’org cliente                  |
| Git HTTPS générique                  | 1        | URL, branche, token. Couvre GitLab, Gitea, Azure DevOps |
| GitLab SaaS, Azure DevOps, Bitbucket | suivants | OAuth nommé                                             |
| SSH                                  | suivant  | Deploy key si le client refuse HTTPS                    |

Contrat, calqué sur les connecteurs de sources :

| Opération  | Rôle                                                         |
| ---------- | ------------------------------------------------------------ |
| `test`     | Le dépôt et la branche répondent                             |
| `discover` | Branches, chemin, dernier commit, droits d’écriture          |
| `pull`     | Lire un commit vers le brouillon d’un domaine                |
| `push`     | Écrire un commit depuis le brouillon ou depuis une signature |

L’hôte Git suit la même règle que les sources : pas de cible vers le réseau interne du plane. Un Git self-hosted n’est joignable que si le data plane tourne dans le réseau du client, ou via un tunnel déclaré.

## Cycle de vie

```text
Atelier / import Git
        │
        ▼
   brouillon Semforge     ← pull d’une branche ou d’une PR
        │
        ▼
   build + tests + diff + blast radius
        │
        ▼
   signature owner/admin  ← seule porte vers le live
        │
        ▼
   tag Git  {domain}/v{n}  + commit du contenu signé
```

| Événement                      | Effet                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| Enregistrer dans l’atelier     | Aucun push. Le hash du brouillon change dans le plane.                                 |
| Commit de brouillon            | Push vers `draft/{domain}`. Live Git et Gold inchangés.                                |
| Importer une branche ou une PR | Remplace le brouillon, invalide le hash, exige un nouveau build.                       |
| Signer                         | Push du snapshot signé sur `main`, tag `{domain}/v{n}`, SHA stocké avec la définition. |
| Commit externe sur `main`      | Dérive visible dans Check. Le Gold live ne bouge pas.                                  |
| Échec du push de signature     | Le Gold reste signé. Semforge marque la synchro en échec et permet de rejouer le push. |

Le rollback Semforge reste un cran Gold. Pour revenir plus loin, on réimporte un tag signé en brouillon, on rebuild, on resigne.

Un seul brouillon par domaine. Un pull remplace ce brouillon. Git ne crée pas de brouillon concurrent.

## Branches

| Branche          | Rôle                                                      |
| ---------------- | --------------------------------------------------------- |
| `main`           | Dernier contenu signé, écrit par Semforge après signature |
| `draft/{domain}` | Travail d’intégration. Jamais lu par `query_metric`       |
| PR vers `main`   | Revue humaine côté Git, puis import en brouillon Semforge |

## Rôles

| Rôle              | Git                                                        |
| ----------------- | ---------------------------------------------------------- |
| `owner` / `admin` | Relier le provider, signer, autoriser le tag               |
| `integrator`      | Commit de brouillon, pull, ouvrir une PR                   |
| `reader`          | Voir la version signée, le tag et le SHA. Pas le brouillon |

## Check et revue

La revue Git est informative. Check affiche l’état de la PR à côté du diff et du blast radius. Signer reste soumis au hash, au build draft, au rôle et au 2FA.

Une option d’organisation « exiger une PR mergée, SHA égal au brouillon » pourra venir ensuite, éteinte par défaut, et seulement si un dépôt est relié.

## Citation

Un chiffre cité pourra ajouter le SHA Git à côté de la version déjà affichée. La citation reste version, lot, fraîcheur, qualité.

## Preuves, dans l’ordre

| Rang | Livrable                                 | Preuve                                                                  |
| ---- | ---------------------------------------- | ----------------------------------------------------------------------- |
| 1    | Export du snapshot signé                 | Après signature, le tag `{domain}/v{n}` contient le même `content_hash` |
| 2    | Connexion provider + `test` / `discover` | Owner relie GitHub ou un Git HTTPS ; le secret ne revient pas à l’écran |
| 3    | Pull vers le brouillon                   | Import change le hash, exige un build, le live est inchangé             |
| 4    | Push du brouillon + PR                   | L’intégrateur ouvre une PR ; la signature reste dans Semforge           |
| 5    | Webhook de dérive                        | Un commit externe sur `main` apparaît dans Check, sans publier          |
| 6    | Second adaptateur nommé                  | Même contrat, GitLab OAuth ou autre provider                            |

Un chiffre cité lit toujours `query_metric` sur le Gold signé. La lignée de réponse remonte jusqu’à la source.

## Hors couche

Terminal. Client Git dans le SaaS. `profiles.yml` libre. Push à chaque enregistrement. Merge Git qui publie le Gold. Secrets, Bronze, Gold ou montants dans un commit. Plane SaaS qui joint un Git interne sans tunnel déclaré.
