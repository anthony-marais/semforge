# Frontière control / data

Ce qui traverse entre les deux plans, comment, et ce qui ne traverse jamais.

## Ce qui traverse

| Du control vers le data                                               | Du data vers le control                                                                                                    |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Commandes (créer une connexion, lancer un run, activer, signer)       | Réponses : identifiants, états, chiffres agrégés                                                                           |
| Un secret de source, une seule fois, à la création ou au remplacement | Événements : `run.failed`, `build.published`, `definition.signed`, `domain.rolled_back`, `freshness.late`, `tenant.erased` |
| L'identité de l'appelant, dans le jeton                               | Résultats de `query_metric` et données de rapport : des agrégats, pas des lignes                                           |
| Un fichier CSV, par une URL de dépôt signée qui pointe vers le lac    | L'aperçu d'un stream (50 lignes, colonnes sensibles hachées), affiché sans être stocké                                     |

## Ce qui ne traverse jamais

- Un secret dans l'autre sens, ou une deuxième fois.
- Un fichier du lac lu par le control plane.
- Une requête SQL écrite par le control plane : il demande une métrique, le plane compile.
- L'identifiant du tenant dans un chemin ou un corps de requête : il vient seulement du jeton.

## Le jeton

- Signé par le control plane en EdDSA (Ed25519), vérifié par le plane avec la clé publique.
- Durée : 5 minutes. Un jeton par appel, ou réutilisé dans sa fenêtre.
- Revendications : `iss`, `aud = data-plane`, `sub` (utilisateur), `tenant`, `role` (`admin`, `editor`, `reader`), `iat`, `exp`, `jti`, et `act` en cas d'usurpation.
- Spécification complète : [jwt](../06-contrats/jwt.md). Reprend l'ADR 0002 actuel.

## La passerelle

Le control plane parle au plane par une seule interface, `PlaneGateway` ([passerelle](../04-control-plane/passerelle-plane.md)) :

- un adaptateur HTTP, typé depuis `contracts/plane-api.openapi.json` ;
- un faux plane en mémoire, pour les tests et le développement de l'interface ;
- la résolution de l'URL : organisation → `DataPlane.baseUrl` ;
- la traduction des codes d'erreur du plane en erreurs tRPC lisibles.

## Règles d'appel

| Règle       | Valeur                                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Version     | Tout sous `/v1` ; une rupture ouvre `/v2`, `/v1` reste le temps de migrer                                                                                                                                          |
| Idempotence | En-tête `Idempotency-Key` sur les `POST` qui créent (connexion, run, signature) ; le plane rejoue la première réponse pendant 24 h                                                                                 |
| Délais      | 5 s pour une lecture, 10 s pour un test de connexion, 15 s pour une métrique, des données de rapport ou l'assistant, 30 s pour une découverte ou un export ([passerelle](../04-control-plane/passerelle-plane.md)) |
| Reprises    | Lectures seulement, deux tentatives ; jamais une écriture                                                                                                                                                          |
| Trace       | En-tête `traceparent` W3C propagé jusqu'au run et aux journaux                                                                                                                                                     |
| Erreurs     | Corps `{code, message, detail?, trace_id}` ; le code est stable, le message est pour un humain                                                                                                                     |

## Les événements

- Le plane écrit l'événement dans `plane.outbox` dans la même transaction que le changement d'état.
- Le worker le livre en `POST` sur `CONTROL_PLANE_EVENTS_URL`, signé avec la clé privée d'événements du plane.
- Le control plane vérifie la signature avec la clé publique enregistrée sur `DataPlane`, ignore un identifiant déjà vu, puis notifie.
- Reprises avec attente croissante pendant 24 h ; au-delà, l'événement est marqué `dead` et visible dans la surveillance.

Format : [événements](../06-contrats/evenements.md).

## Plane injoignable

Le control plane reste utilisable pour tout ce qu'il possède (comptes, membres, réglages). Les écrans de données affichent l'état « Data plane unreachable » et l'heure du dernier contact réussi. Aucun chiffre n'est servi depuis un cache du control plane.
