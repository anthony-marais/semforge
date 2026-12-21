# Placements

Le même data plane tourne à trois endroits. Le code ne change pas ; la configuration et les contrôles au démarrage changent.

## Les trois placements

|                       | `atelier`                        | `heberge`                                                                                                                    | `site-client`                                                                             |
| --------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Où                    | Poste du développeur             | Infrastructure Semforge, UE                                                                                                  | Réseau du client                                                                          |
| Pour qui              | Développement, recette           | Clients du wedge                                                                                                             | Clients qui exigent que la donnée ne sorte pas                                            |
| Réseau                | Tout en local                    | L'API du plane n'accepte que le control plane ; Postgres accepte en plus, en TLS, les seuls rôles `g_<tenant>_bi` (Power BI) | Aucun port entrant ; canal sortant vers le SaaS ; Power BI lit depuis le réseau du client |
| Clés                  | Clés de développement autorisées | Clés de production obligatoires                                                                                              | Clés générées chez le client                                                              |
| Modèle de l'assistant | Local (petit modèle)             | Local, sur l'infrastructure Semforge                                                                                         | Local, chez le client                                                                     |
| Livré en              | v1                               | v1                                                                                                                           | Plus tard                                                                                 |

## Configuration

| Variable               | Rôle                                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `DATA_PLANE_PLACEMENT` | `atelier`, `heberge` ou `site-client` ; pilote les contrôles au démarrage                          |
| `DATA_PLANE_SITE`      | Étiquette libre affichée dans l'app (`local`, `eu`, `fr`, `client-lan`) ; distincte de `S3_REGION` |

Liste complète des variables : [secrets et clés](../08-exploitation/secrets-et-cles.md).

## Contrôles au démarrage

Le plane refuse de démarrer si :

- `heberge` ou `site-client` et une valeur de `deploy/atelier/atelier.env` est présente (clé des secrets, clé de hachage, clé des événements, clé publique de jeton `atelier`, identifiants S3 de l'atelier) ;
- `heberge` et `CONTROL_PLANE_EVENTS_URL` n'est pas en HTTPS ;
- la base n'est pas à la dernière migration ;
- le bucket `lake` est injoignable.

Chaque refus écrit un code et la variable en cause. Reprend `deploy_checks.py`.

## Plusieurs planes

Le control plane connaît les planes par la table `DataPlane` (nom, site, URL, clé publique d'événements, état). Chaque organisation pointe vers un plane (`Organization.dataPlaneId`). En v1, un plane hébergé suffit ; la table existe pour ne pas avoir à migrer quand un deuxième site arrive.

## Site client, plus tard

Décision reprise de l'ADR 0004 : le plane chez le client n'ouvre aucun port entrant.

Esquisse pour la tranche qui le construira :

1. Le plane ouvre une connexion sortante persistante (WebSocket sur HTTPS) vers un relais du control plane.
2. Le relais pousse les commandes dans ce canal ; le plane répond dans le même canal.
3. Les événements suivent le chemin actuel (webhook sortant).
4. Le plane installe et met à jour depuis un paquet rendu par `plane-admin render-install --placement site-client`.

Ce canal ne change pas l'API : la passerelle du control plane choisit le transport selon le placement du plane.
