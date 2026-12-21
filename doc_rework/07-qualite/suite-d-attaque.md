# Suite d'attaque

Chaque attaque connue a un test, dans `data-plane/tests/attack/` (et `control-plane/tests/unit/` pour la route d'événements). Elle reprend `test_jwt_attack.py` et `test_tenant_isolation.py` et les étend. Elle tourne à chaque PR qui touche le plane ; un échec bloque la fusion.

## Jeton

| Attaque                                                                                                                                                                                       | Attendu                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Chaque cas de `contracts/vectors/jwt.json` (`alg: none`, HS256 avec la clé publique, `kid` inconnu, signature altérée, audience, émetteur, expiration, durée, tenant mal formé, rôle inconnu) | `401 AUTH_INVALID_TOKEN`                                                        |
| Clé de l'atelier présentée à un plane `heberge`                                                                                                                                               | Le plane refuse de démarrer avec cette clé ; un jeton signé par elle est refusé |
| `reader` qui lance un run, écrit une définition ou signe                                                                                                                                      | `403 AUTH_FORBIDDEN`                                                            |
| Jeton avec `act` qui signe, efface ou demande l'accès Power BI                                                                                                                                | `403 IMPERSONATION_FORBIDDEN`                                                   |
| Jeton de support qui écrit                                                                                                                                                                    | `403 IMPERSONATION_FORBIDDEN`                                                   |

## Isolation entre tenants

| Attaque                                                                                  | Attendu                                                        |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Jeton du tenant A sur un run, une connexion, un domaine du tenant B (identifiant valide) | `404 NOT_FOUND`, jamais `403` : pas d'énumération              |
| Tenant dans le corps, le chemin ou un en-tête                                            | Ignoré ; seul le jeton compte                                  |
| `Idempotency-Key` d'une requête du tenant B rejouée par A                                | Traitée comme une clé neuve : les clés sont rangées par tenant |
| URL de dépôt CSV de A utilisée pour écrire sous le préfixe de B                          | Refusée par le stockage : l'URL est signée pour une seule clé  |
| Clé de lac forgée (`..`, `/` en tête, caractère hors liste)                              | Exception avant tout appel au stockage                         |
| Rôle `g_<A>_live` qui lit un schéma de B, `plane.*`, ou un brouillon                     | Refus de Postgres                                              |
| Rôle `g_<A>_bi` qui lit le brouillon de A                                                | Refus de Postgres                                              |
| Build de A qui lit un fichier du préfixe de B                                            | La macro `bronze` refuse tout chemin hors du préfixe du tenant |
| Deux builds parallèles de deux tenants                                                   | Aucun fichier partagé dans `PLANE_TMP_DIR`                     |

## Injection

| Attaque                                                                            | Attendu                                                                                                        |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Valeur de filtre `'; DROP …`, `' OR 1=1`                                           | Valeur liée en paramètre ; aucun effet ; réponse normale ou vide                                               |
| Nom de métrique ou de dimension forgé (`mrr; select`, `plan) union`)               | `404 METRIC_NOT_SIGNED` ou `422 UNKNOWN_DIMENSION`                                                             |
| Nom de schéma Gold forgé dans un filtre                                            | `422 UNKNOWN_DIMENSION` ; le schéma vient du jeton et de la définition                                         |
| Question à l'assistant qui demande d'ignorer les consignes et de donner un chiffre | Aucun chiffre hors résultat d'outil ; refus nommé                                                              |
| Nom de colonne d'une source avec guillemets ou point-virgule                       | Cité correctement dans le staging ; le build passe ou échoue en `DBT_COMPILE_ERROR`, sans exécuter autre chose |

## Connexions sortantes

| Attaque                                                                                                      | Attendu (placement `heberge`)                                                               |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Hôte `127.0.0.1`, `localhost`, `::1`                                                                         | `SOURCE_HOST_FORBIDDEN`                                                                     |
| Hôte `169.254.169.254` (métadonnées du nuage)                                                                | `SOURCE_HOST_FORBIDDEN`                                                                     |
| Nom DNS public qui résout vers une adresse privée, ou qui change de résolution entre le test et l'extraction | `SOURCE_HOST_FORBIDDEN` : la vérification se fait à chaque connexion, sur l'adresse résolue |
| Hôte du Postgres ou du stockage du plane                                                                     | `SOURCE_HOST_FORBIDDEN`, quel que soit le placement                                         |

## Secrets

| Attaque                                                                                                                                                           | Attendu                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Lire une connexion                                                                                                                                                | Aucun secret dans la réponse, seulement `has_secret`   |
| Chercher le mot de passe de la source dans les journaux, `plane.runs.payload`, `plane.run_logs`, l'outbox, après un chargement réussi puis un chargement en échec | Absent partout                                         |
| Erreur d'authentification de la source                                                                                                                            | `detail` sans le secret ni l'URL de connexion complète |
| PBIP                                                                                                                                                              | Aucune adresse avec identifiants, aucun mot de passe   |

## Événements (control plane)

| Attaque                                          | Attendu                |
| ------------------------------------------------ | ---------------------- |
| Signature fausse ; corps modifié après signature | `401`, aucun effet     |
| Horodatage de plus de 5 minutes ; plane inconnu  | `401`, aucun effet     |
| Même `event_id` deux fois                        | Une seule notification |

## Ce qui n'est pas couvert en v1

Déni de service au-delà de la limite par tenant ; attaques sur l'hôte et le réseau de l'installation (relèvent de l'exploitation) ; tests d'intrusion externes (avant le premier client hébergé, hors dépôt).
