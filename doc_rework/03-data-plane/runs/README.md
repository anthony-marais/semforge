# Runs

Tout travail long est un run : un chargement (`load`) ou une construction (`build`). Une file dans Postgres, un worker, des dépendances, un planificateur, une outbox. Étend l'ADR 0001 ([ADR 07](../../02-architecture/decisions/adr-07-file-planificateur-evenements.md)).

## Types et étapes

| Type    | Porte sur                                         | Étapes                                   |
| ------- | ------------------------------------------------- | ---------------------------------------- |
| `load`  | Une connexion, ses streams choisis (ou une liste) | `connect` → `extract` → `land` → `gate`  |
| `build` | Un domaine, une cible (`draft` ou `live`)         | `prepare` → `dbt` → `export` → `publish` |

`refresh` n'est pas un type : c'est une demande qui crée un `load` par connexion liée dans la définition signée et un `build live` qui dépend de ces chargements.

## États

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running : prise par un worker
  queued --> cancelled : annulation
  running --> succeeded
  running --> queued : erreur transitoire, tentatives restantes
  running --> failed : erreur permanente ou tentatives épuisées
  running --> cancelled : annulation demandée, vue entre deux étapes
  succeeded --> [*]
  failed --> [*]
  cancelled --> [*]
```

## Prise d'un run

```sql
WITH candidate AS (
  SELECT r.run_id
  FROM plane.runs r
  WHERE r.status = 'queued'
    AND r.next_attempt_at <= now()
    AND NOT EXISTS (
      SELECT 1 FROM plane.runs d
      WHERE d.run_id = ANY (r.depends_on) AND d.status IN ('queued', 'running'))
  ORDER BY (SELECT count(*) FROM plane.runs x
            WHERE x.tenant_id = r.tenant_id AND x.status = 'running'),
           r.created_at
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
UPDATE plane.runs r
SET status = 'running', worker_id = $1, heartbeat_at = now(),
    started_at = coalesce(r.started_at, now()), attempts = r.attempts + 1
FROM candidate c
WHERE r.run_id = c.run_id
RETURNING r.*;
```

- **Équité** : le tenant qui a le moins de runs en cours passe d'abord.
- **Dépendances** : un run attend que ses dépendances soient terminées. Au démarrage, si l'une a échoué ou a été annulée, il échoue en `UPSTREAM_FAILED` sans rien faire.
- **Un build à la fois** par `(tenant, domaine, cible)` : le build prend un verrou consultatif Postgres sur cette clé ; s'il ne l'obtient pas, il retourne en file avec un délai de 15 secondes, sans compter de tentative.
- **Un chargement à la fois** par connexion, avec le même mécanisme.

## Battement de cœur et reprise

- Le worker met à jour `heartbeat_at` toutes les 30 secondes pendant un run.
- Toutes les 60 secondes, il cherche les runs `running` sans battement depuis 120 secondes : ils repartent en file avec `WORKER_LOST`, ou passent en `failed` si les tentatives sont épuisées.
- Erreur transitoire : retour en file, `next_attempt_at = now() + min(2^attempts, 300) s`. Erreur permanente : `failed` tout de suite.
- `max_attempts` = 5 ; `INTERNAL` est limité à 3.

## Exécution

- `PLANE_WORKER_CONCURRENCY` runs en parallèle par processus (2 par défaut).
- dlt et dbt tournent dans des **sous-processus** : on peut les tuer à l'annulation, leur mémoire est rendue à la fin.
- Chaque run a son dossier temporaire sous `PLANE_TMP_DIR/<run_id>/`, supprimé à la fin quoi qu'il arrive.
- Chaque étape écrit une ligne `plane.run_steps` (début, fin, statut, détail chiffré : lignes, octets, durée) et des lignes de journal.

## Annulation

- `queued` : passe en `cancelled` immédiatement.
- `running` : `cancel_requested = true` ; le worker le voit entre deux étapes et pendant les sous-processus (vérification toutes les 5 secondes), tue le sous-processus, nettoie, passe en `cancelled`.
- Une publication en cours (étape `publish`) n'est pas interrompue : elle est courte et transactionnelle.

## Planificateur

Une boucle du worker, toutes les 30 secondes :

1. Prend les lignes `plane.schedules` dues (`next_due_at <= now()`) avec `FOR UPDATE SKIP LOCKED`.
2. Saute un domaine sans version signée, ou qui a déjà un rafraîchissement en file ou en cours.
3. Crée le rafraîchissement (`requested_by = 'scheduler'`) et calcule le prochain `next_due_at` dans le fuseau de la planification.
4. Si le dernier lot en ligne a plus de deux fois la cadence, écrit l'événement `freshness.late` (une fois par retard).

## Outbox

Toutes les 5 secondes, le worker livre les événements `pending` dus ([événements](../../06-contrats/evenements.md)) : succès → `delivered` ; échec → attente croissante de 1 minute à 1 heure ; au-delà de 24 heures → `dead`, visible dans la surveillance.

## Usage

À la fin d'un run, une ligne `plane.run_usage` (lignes, octets, `compute_ms`) et une mise à jour de `plane.tenant_usage` du jour. L'API compte les requêtes de métriques et les questions en mémoire et les écrit chaque minute.
