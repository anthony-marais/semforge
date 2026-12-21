# Publication Gold

Le Gold change d'un coup ou pas du tout. Chaque publication écrit dans un schéma temporaire, puis bascule par renommage de schémas dans une transaction.

## Les quatre emplacements

| Emplacement | Schéma                        | Lu par             |
| ----------- | ----------------------------- | ------------------ |
| En ligne    | `g_<tenant>__<domain>`        | `g_<tenant>_live`  |
| Brouillon   | `g_<tenant>__<domain>__draft` | `g_<tenant>_draft` |
| Précédent   | `g_<tenant>__<domain>__prev`  | personne           |
| En cours    | `g_<tenant>__<domain>__next`  | personne           |

## Étape `publish`

1. `DROP SCHEMA IF EXISTS …__next CASCADE` ; `CREATE SCHEMA …__next`.
2. DuckDB attache Postgres (`ATTACH … (TYPE postgres)`) et crée chaque table `gold` du pack dans `__next` par `CREATE TABLE … AS SELECT`.
3. Index sur le grain de chaque table et sur la colonne de mois ; `ANALYZE`.
4. Commentaires : sur le schéma `batch:<batch_id>`, sur chaque table sa description du pack.
5. Transaction de bascule (ci-dessous).
6. En cas d'échec à n'importe quelle étape : `DROP SCHEMA …__next CASCADE`, le lot passe en `discarded`, le Gold visible n'a pas changé.

## Transaction de bascule

```sql
BEGIN;
SELECT signed_version FROM plane.activations
 WHERE tenant_id = $tenant AND domain = $domain
 FOR UPDATE;
-- cible live : la version signée doit être celle du build
-- sinon ROLLBACK et DEFINITION_CHANGED

-- cible draft
DROP SCHEMA IF EXISTS g_t__d__draft CASCADE;
ALTER SCHEMA g_t__d__next RENAME TO g_t__d__draft;
GRANT USAGE ON SCHEMA g_t__d__draft TO g_t_draft;
GRANT SELECT ON ALL TABLES IN SCHEMA g_t__d__draft TO g_t_draft;

-- cible live
DROP SCHEMA IF EXISTS g_t__d__prev CASCADE;
ALTER SCHEMA g_t__d RENAME TO g_t__d__prev;            -- s'il existe
REVOKE ALL ON SCHEMA g_t__d__prev FROM g_t_live;
REVOKE ALL ON ALL TABLES IN SCHEMA g_t__d__prev FROM g_t_live;
ALTER SCHEMA g_t__d__next RENAME TO g_t__d;
GRANT USAGE ON SCHEMA g_t__d TO g_t_live;
GRANT SELECT ON ALL TABLES IN SCHEMA g_t__d TO g_t_live;

UPDATE plane.gold_batches SET status = … ;               -- nouveau lot, ancien live → prev, ancien prev → discarded
INSERT INTO plane.outbox (…) VALUES (… 'build.published' …);
COMMIT;
```

Les renommages ne copient rien : la bascule prend quelques millisecondes, quelle que soit la taille du Gold.

## Signer, c'est promouvoir le brouillon

`POST /v1/domains/{domain}/definition/sign {content_hash}` :

1. Vérifie que `content_hash` est celui du brouillon (`DEFINITION_HASH_MISMATCH` sinon).
2. Vérifie qu'il existe un lot `draft` construit avec cette empreinte (`DRAFT_NOT_BUILT`) et sans test bloquant en échec (`DRAFT_TESTS_FAILED`).
3. Dans une transaction :
   - la définition passe en `signed` avec `signed_by` et `signed_at`, l'ancienne signée en `superseded` ;
   - `activations.signed_version` prend la nouvelle version ;
   - le schéma en ligne devient `__prev`, `__draft` devient le schéma en ligne, droits réécrits ;
   - le lot passe de `draft` à `live` ;
   - événement `definition.signed`.
4. Aucun recalcul : ce qui a été relu est exactement ce qui est publié.

Après la signature, il n'y a plus de brouillon ; la prochaine modification en crée un nouveau (version `n+1`).

## Retour arrière

`POST /v1/domains/{domain}/rollback` (admin) :

- échange le schéma en ligne et `__prev`, droits compris ;
- remet `activations.signed_version` à la version de définition du lot restauré ;
- le lot restauré redevient `live`, l'autre `prev` ;
- événement `domain.rolled_back`.

Un seul cran : après un retour arrière, un deuxième retour arrière revient à l'état d'avant. La planification continue avec la version de définition restaurée.

## Lecture

- `query_metric` lit avec `SET LOCAL ROLE g_<tenant>_live` (ou `_draft`), en lecture seule, `statement_timeout` 10 s, `search_path` vide, noms de schéma qualifiés.
- Power BI lit avec la connexion `g_<tenant>_bi`, membre de `g_<tenant>_live` : il ne voit ni le brouillon ni le précédent.
- Une requête en cours pendant une bascule finit sur l'ancien schéma (verrous Postgres) ; la suivante lit le nouveau.
