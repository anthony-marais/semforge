# Événements data plane → control plane

Le plane prévient le control plane de ce qui l'intéresse, en webhook signé, depuis une outbox ([runs](../03-data-plane/runs/README.md#outbox)). Le control plane ne sonde jamais le plane pour savoir ce qui a changé.

## Requête

`POST <CONTROL_PLANE_EVENTS_URL>` (en HTTPS hors atelier), un événement par requête, délai 10 s.

| En-tête                | Valeur                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `Content-Type`         | `application/json`                                                                                      |
| `X-Semforge-Plane`     | Le `slug` du plane, tel qu'enregistré dans `DataPlane`                                                  |
| `X-Semforge-Timestamp` | Secondes epoch de l'envoi                                                                               |
| `X-Semforge-Signature` | `ed25519=<base64url>` : signature Ed25519 de `<timestamp>.<corps brut>` avec `PLANE_EVENTS_PRIVATE_KEY` |
| `traceparent`          | La trace de l'opération qui a produit l'événement                                                       |

## Enveloppe

```json
{
	"event_id": "0193f1d4-5c2e-7b1a-9e44-2f6d1c0b7a90",
	"type": "build.published",
	"version": 1,
	"tenant": "t4k9m2x7q1ab",
	"occurred_at": "2026-11-26T05:03:41Z",
	"data": {}
}
```

`event_id` est un UUID v7, unique ; l'événement est écrit dans la même transaction que le changement d'état qu'il annonce.

## Types (`version: 1`)

| Type                 | Quand                                          | `data`                                                                                                                                                                               |
| -------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `run.failed`         | Un run passe en `failed`                       | `run_id`, `kind` (`load`, `build`), `target` (`draft`, `live`, pour un build), `domain`, `connection_id`, `code`, `message`, `attempts`, `requested_by` (utilisateur ou `scheduler`) |
| `build.published`    | Un lot est publié (brouillon ou en ligne)      | `run_id`, `domain`, `target`, `batch_id`, `definition_version`, `content_hash`, `quality` (`ok`, `warning`), `warnings`, `data_as_of`, `requested_by`                                |
| `definition.signed`  | Une définition est signée                      | `domain`, `definition_version`, `content_hash`, `batch_id`, `signed_by`, `signed_at`                                                                                                 |
| `domain.rolled_back` | Retour au lot précédent                        | `domain`, `from_batch_id`, `to_batch_id`, `definition_version`, `by`                                                                                                                 |
| `freshness.late`     | Le lot en ligne a plus de deux fois la cadence | `domain`, `built_at`, `cadence`, `late_since`                                                                                                                                        |
| `tenant.erased`      | L'effacement est terminé                       | `erased_at`, `requested_by`                                                                                                                                                          |

Un événement porte assez d'état pour être traité seul : le control plane ne dépend pas de l'ordre d'arrivée.

## Réponses et reprises

| Réponse du control plane                                                                                                      | Effet côté plane                                              |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `2xx`                                                                                                                         | `delivered`                                                   |
| `200` pour un `event_id` déjà vu ou un tenant inconnu (sauf `tenant.erased`, rattaché par la ligne d'audit de la suppression) | `delivered` (rien à refaire)                                  |
| `401` signature refusée, `5xx`, délai, réseau                                                                                 | Nouvel essai, attente croissante de 1 minute à 1 heure        |
| Au-delà de 24 heures                                                                                                          | `dead`, visible dans la surveillance et dans `GET /v1/status` |

Livraison « au moins une fois » : le control plane dédoublonne par `event_id` (`PlaneEvent`).

## Vérification côté control plane

1. `X-Semforge-Plane` désigne un `DataPlane` actif ; sinon `401`.
2. `X-Semforge-Timestamp` à moins de 5 minutes de l'horloge ; sinon `401`.
3. Signature valide avec `DataPlane.eventsPublicKey` ; sinon `401`, sans traitement.
4. Corps conforme à `events.schema.json` pour son `type` et sa `version` ; sinon `400` et une ligne de journal.

## Vecteurs (`contracts/vectors/events.json`)

Une clé de test, un événement de chaque type signé, et trois refus : horodatage de plus de 5 minutes, corps modifié après signature, plane inconnu. Le worker du plane produit les signatures attendues ; la route du control plane les accepte ou les refuse comme indiqué.
