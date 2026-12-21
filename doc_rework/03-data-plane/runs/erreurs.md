# Codes d'erreur

Une erreur a un code stable. L'API le renvoie, le run le garde, l'écran le traduit avec une action. Les messages ci-dessous sont ceux de l'écran (anglais dans l'interface, français ici pour la relecture).

## Erreurs de run

| Code                       | Type                  | Étape            | Message                                                        | Action proposée                                                              |
| -------------------------- | --------------------- | ---------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `SOURCE_UNREACHABLE`       | transitoire           | `connect`        | La source ne répond pas                                        | Vérifier l'hôte, le port, le pare-feu                                        |
| `SOURCE_AUTH_FAILED`       | permanent             | `connect`        | Identifiants refusés par la source                             | Remplacer le secret                                                          |
| `SOURCE_HOST_FORBIDDEN`    | permanent             | `connect`        | L'hôte vise une adresse interdite depuis ce plane              | Donner l'adresse publique de la source, ou installer le plane chez le client |
| `SOURCE_PERMISSION_DENIED` | permanent             | `extract`        | L'utilisateur ne peut pas lire ce stream                       | Donner le droit de lecture                                                   |
| `SOURCE_RATE_LIMITED`      | transitoire           | `extract`        | La source limite le débit                                      | Aucune ; reprise automatique                                                 |
| `SOURCE_TIMEOUT`           | transitoire           | `extract`        | La lecture a dépassé le délai                                  | Aucune ; si ça persiste, passer le stream en `append`                        |
| `STREAM_NOT_FOUND`         | permanent             | `extract`        | Le stream n'existe plus dans la source                         | Relancer la découverte                                                       |
| `UPLOAD_INVALID`           | permanent             | `land`           | Fichier illisible (encodage, séparateur, en-tête)              | Corriger le fichier                                                          |
| `GATE_REJECTED`            | permanent             | `gate`           | L'extraction ne passe pas les contrôles                        | Voir le détail : `unreadable`, `schema`, `volume_drop`, `sensitive`          |
| `STORAGE_UNAVAILABLE`      | transitoire           | `land`, `export` | Le stockage objet ne répond pas                                | Aucune ; l'exploitation est prévenue                                         |
| `BINDING_INCOMPLETE`       | permanent             | `prepare`        | Une entrée requise n'est pas liée                              | Lier l'entrée                                                                |
| `BINDING_COLUMN_MISSING`   | permanent             | `prepare`        | Une colonne liée manque dans la dernière extraction            | Corriger la liaison ou la source                                             |
| `NO_EXTRACT`               | permanent             | `prepare`        | Aucun chargement réussi pour un stream lié                     | Charger la source                                                            |
| `UPSTREAM_FAILED`          | permanent             | `prepare`        | Un chargement dont ce build dépend a échoué                    | Ouvrir le chargement                                                         |
| `DBT_COMPILE_ERROR`        | permanent             | `dbt`            | Le pack ne compile pas avec cette définition                   | Support : défaut du pack                                                     |
| `DBT_RUNTIME_ERROR`        | permanent             | `dbt`            | Un modèle a échoué                                             | Voir le journal du modèle                                                    |
| `TEST_BLOCKING_FAILED`     | permanent             | `dbt`            | Un test bloquant échoue ; rien n'est publié                    | Voir le test et les lignes en cause                                          |
| `PUBLISH_FAILED`           | transitoire           | `publish`        | La publication Gold a échoué ; le Gold en ligne n'a pas changé | Aucune ; reprise                                                             |
| `DEFINITION_CHANGED`       | permanent             | `publish`        | La version signée a changé pendant le build ; lot abandonné    | Aucune ; le prochain rafraîchissement suit la nouvelle version               |
| `WORKER_LOST`              | transitoire           | toutes           | Le worker s'est arrêté pendant le run                          | Aucune ; reprise                                                             |
| `CANCELLED`                | —                     | toutes           | Annulé par l'utilisateur                                       | —                                                                            |
| `INTERNAL`                 | transitoire, 3 essais | toutes           | Erreur interne                                                 | Support, avec l'identifiant de trace                                         |

## Erreurs d'API

| Code                       | HTTP | Quand                                                                                                                      |
| -------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_INVALID_TOKEN`       | 401  | Jeton absent, mal signé, expiré, mauvaise audience                                                                         |
| `AUTH_FORBIDDEN`           | 403  | Rôle insuffisant pour l'action                                                                                             |
| `IMPERSONATION_FORBIDDEN`  | 403  | Action interdite à un jeton qui porte `act` : signature, effacement, accès Power BI ; toute écriture d'un jeton de support |
| `TENANT_NOT_FOUND`         | 404  | Tenant jamais ouvert                                                                                                       |
| `TENANT_ERASED`            | 410  | Tenant effacé                                                                                                              |
| `NOT_FOUND`                | 404  | Objet inconnu dans ce tenant                                                                                               |
| `VALIDATION_FAILED`        | 400  | Corps invalide ; `detail` liste les champs                                                                                 |
| `CONNECTION_IN_USE`        | 409  | Suppression d'une connexion liée ; `detail` nomme les domaines                                                             |
| `DEFINITION_HASH_MISMATCH` | 409  | L'empreinte envoyée à la signature n'est pas celle du brouillon                                                            |
| `DRAFT_NOT_BUILT`          | 409  | Aucun lot brouillon construit avec cette empreinte                                                                         |
| `DRAFT_TESTS_FAILED`       | 409  | Le lot brouillon a un test bloquant en échec                                                                               |
| `METRIC_NOT_SIGNED`        | 404  | Métrique inconnue ou non signée pour ce lecteur                                                                            |
| `NO_LIVE_BATCH`            | 409  | Aucun lot en ligne pour ce domaine                                                                                         |
| `UNKNOWN_DIMENSION`        | 422  | Ventilation ou filtre sur une dimension non déclarée                                                                       |
| `OUT_OF_PERIMETER`         | 422  | Construction Ossie que le moteur maison ne compile pas                                                                     |
| `RATE_LIMITED`             | 429  | Plus de 20 requêtes par seconde soutenues pour ce tenant                                                                   |
| `QUERY_TIMEOUT`            | 503  | Une requête du Gold a dépassé 10 s ; rien n'est rendu partiellement                                                        |
| `PLANE_UNAVAILABLE`        | 503  | Base ou stockage indisponible                                                                                              |

## Règles

- Un code ne change pas de sens. Un nouveau cas = un nouveau code.
- Le message par défaut est en anglais dans l'API ; l'app traduit à partir du code.
- `detail` ne contient jamais de secret ni de ligne de donnée.
- Un test vérifie que chaque code levé dans le code existe dans le catalogue et dans les messages de l'app.
