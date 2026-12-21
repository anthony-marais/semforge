# Passerelle vers le plane

La seule porte du control plane vers les données : `server/plane/`. Reprend le principe de `lib/plane/` (passerelle, faux plane, jeton), sans les clients par sous-domaine (`client-lake`, `client-packs`, `client-platform`, `client-sources`) ni l'empaquetage de packs.

## Interface

```ts
export interface PlaneGateway {
	tenant: { open(); read(); erase(confirm: string) };
	catalog: { connectors(); packs() };
	connections: {
		list();
		create(input, key);
		get(id);
		update(id, input);
		remove(id);
		test(id);
		discover(id);
		preview(id, stream, limit);
		upload(input);
	};
	runs: {
		create(input, key);
		list(query);
		get(id);
		logs(id, cursor);
		cancel(id);
	};
	domains: {
		proposals();
		list();
		get(d);
		update(d, input);
		rollback(d);
		definition(d);
		saveDefinition(d, input);
		sign(d, contentHash, key);
		lineage(d, target);
	};
	metrics: { list(target); query(input) };
	reports: { list(); data(id, input) };
	assistant: { ask(input) };
	exports: { pbip(domain): Promise<ReadableStream>; biCredentials() };
	status: { get(); usage(range) };
}
```

Une méthode par opération de l'API ([routes](../03-data-plane/api/routes.md)). Les types d'entrée et de sortie viennent de `contracts/ts`, générés depuis l'OpenAPI ; un écart casse la compilation.

`planeFor(organization, caller)` rend une passerelle liée à un tenant, un rôle plane et une trace : les routeurs n'ont pas de tenant à passer.

## Adaptateur HTTP (`http.ts`)

| Sujet       | Règle                                                                                                                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL         | `DataPlane.baseUrl` de l'organisation                                                                                                                                                                                   |
| Jeton       | Un jeton signé par appel, ou réutilisé tant qu'il lui reste plus de 60 s ([jwt](../06-contrats/jwt.md))                                                                                                                 |
| Délais      | 5 s lecture, 10 s test de connexion, 15 s métriques, données de rapport et assistant, 30 s découverte et exports. Le plane coupe une requête du Gold à 10 s et répond `QUERY_TIMEOUT` avant que la passerelle abandonne |
| Reprises    | Deux, sur les lectures seulement, pour un réseau coupé ou un `503`                                                                                                                                                      |
| Idempotence | `Idempotency-Key` sur `connections.create`, `runs.create`, `domains.sign`                                                                                                                                               |
| Trace       | `traceparent` créé ou propagé ; l'identifiant est rendu à l'écran avec toute erreur                                                                                                                                     |
| PBIP        | Relayé en flux par `app/api/exports/pbip`, sans passer par la mémoire                                                                                                                                                   |

## Jeton (`token.ts`)

- Signé avec `jose` (`EdDSA`), clé privée `CONTROL_PLANE_JWT_PRIVATE_KEY`, identifiant `CONTROL_PLANE_JWT_KID`.
- `sub` = l'utilisateur ; `tenant` = `organization.tenantId` ; `role` = `planeRoleFor(member.role)` ; `act` = l'admin plateforme pendant une usurpation.
- Durée 5 minutes. Jamais envoyé au navigateur.

## Erreurs (`errors.ts`)

| Plane                        | tRPC                                        | Écran                                                                |
| ---------------------------- | ------------------------------------------- | -------------------------------------------------------------------- |
| `401 AUTH_INVALID_TOKEN`     | `INTERNAL_SERVER_ERROR` (c'est notre faute) | « Something went wrong », trace                                      |
| `403 *`                      | `FORBIDDEN`                                 | Message du code                                                      |
| `404 *`, `410 TENANT_ERASED` | `NOT_FOUND`                                 | Message du code                                                      |
| `409 *`                      | `CONFLICT`                                  | Message du code et action (ex. `CONNECTION_IN_USE` nomme le domaine) |
| `400`, `422`                 | `BAD_REQUEST`                               | Champs en erreur                                                     |
| `429`                        | `TOO_MANY_REQUESTS`                         | « Try again in a moment »                                            |
| `503 QUERY_TIMEOUT`          | `TIMEOUT`                                   | Message du code : réduire la période ou la ventilation               |
| `503`, délai, réseau         | `SERVICE_UNAVAILABLE`                       | « Data plane unreachable », heure du dernier contact                 |

Chaque code du [catalogue](../03-data-plane/runs/erreurs.md) a un message dans `messages/en.json` ; un test le vérifie.

## Faux plane (`fake.ts`)

- Implémente `PlaneGateway` en mémoire, avec les mêmes codes d'erreur.
- Sert aux tests Vitest des routeurs et au développement des écrans (`PLANE_MODE=fake`).
- Rejoue un parcours : une connexion Postgres de la recette, un domaine proposé, un brouillon, des chiffres tirés de `expected_mrr.json`.
- La même suite de contrat (`tests/contract/`) tourne contre le faux plane et contre le vrai dans la CI : s'ils divergent, la CI casse.

## Dépôt CSV

1. `sources.upload` appelle `connections.upload` et rend `put_url` au navigateur.
2. Le navigateur envoie le fichier directement au lac (`PUT` sur l'URL signée). Le bucket n'accepte en CORS que l'origine de l'app.
3. `sources.load` crée le run `load` avec `upload_id`.

Le fichier ne passe jamais par le serveur du control plane.

## Événements reçus (`events.ts`)

`POST /api/plane/events`, appelé par le worker du plane ([contrat](../06-contrats/evenements.md)) :

1. Lit `X-Semforge-Plane`, retrouve le `DataPlane` et sa clé publique.
2. Vérifie la signature Ed25519 sur `horodatage + "." + corps brut`, et un horodatage à moins de 5 minutes.
3. Ignore un `event_id` déjà présent dans `PlaneEvent` (répond `200`).
4. Retrouve l'organisation par `tenant`, applique les règles de notification, écrit `PlaneEvent`, répond `200`. Un tenant inconnu répond `200` sans effet, sauf `tenant.erased`, rattaché par la ligne d'audit de la suppression.
5. Une signature fausse : `401` et une ligne de journal ; jamais de traitement.

Met à jour `DataPlane.lastSeenAt` à chaque événement valide et à chaque appel réussi.
