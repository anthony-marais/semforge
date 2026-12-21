# Lac

Un bucket, `lake`. Un préfixe par tenant. Le Bronze y vit en Parquet, une extraction par dossier, décrite par un manifeste. Reprend l'esprit de `docs/02-architecture/contrat-bronze.md`, sans Iceberg.

## Clés

```text
<tenant>/bronze/<connection_id>/<stream>/<extract_id>/part-0000.parquet
<tenant>/bronze/<connection_id>/<stream>/<extract_id>/_manifest.json
<tenant>/uploads/<upload_id>/<filename>
<tenant>/silver/<domain>/<batch_id>/<model>.parquet
<tenant>/silver/<domain>/<batch_id>/_rejects/<model>.parquet
<tenant>/runs/<run_id>/manifest.json            # manifeste dbt
<tenant>/runs/<run_id>/run_results.json
```

`<stream>` est normalisé pour une clé : minuscules, `.` remplacé par `__` (`public__subscription_month`).

## Garde de préfixe

Toute clé passe par une seule fonction, `core.storage.key(tenant, *parts)` :

- le tenant vient du contexte de l'appelant, jamais d'un argument libre ;
- chaque partie est validée (`[a-z0-9_\-.]`, pas de `..`, pas de `/` en tête) ;
- une clé lue est vérifiée : elle commence par `<tenant>/`.

Les URL de dépôt signées (CSV) sont limitées à une clé exacte, une taille maximale et 15 minutes.

## Contrat Bronze

Une extraction est une **copie fidèle** d'un stream à un instant :

- colonnes de la source, noms et valeurs tels quels ; montants dans l'unité de la source (centimes Stripe compris) ;
- deux colonnes ajoutées : `_extract_id` (uuid) et `_extracted_at` (timestamp UTC) ;
- colonnes sensibles du stream remplacées par leur HMAC ([sécurité](../../02-architecture/securite.md#données-personnelles)) ;
- jamais modifiée après écriture ; une nouvelle extraction crée un nouveau dossier.

## Manifeste

```json
{
	"extract_id": "0193f0d2-7c1e-7a51-9b0e-5d1f2c3a4b5c",
	"tenant": "t4k9m2x7q1ab",
	"connection_id": "0193f0c8-…",
	"connector": "postgres",
	"stream": "public.subscription_month",
	"mode": "full",
	"cursor": null,
	"extracted_at": "2026-11-26T05:00:12Z",
	"row_count": 5280,
	"files": [
		{
			"key": "t4k9m2x7q1ab/bronze/…/part-0000.parquet",
			"rows": 5280,
			"bytes": 182311,
			"sha256": "…"
		}
	],
	"schema": [{ "name": "account_id", "type": "string", "nullable": false }],
	"sensitive_hashed": [],
	"tools": { "plane": "1.0.0", "dlt": "1.x" }
}
```

Le manifeste est écrit **après** les fichiers ; la ligne `plane.extracts` est écrite **après** le manifeste. Une extraction sans ligne en base n'existe pas pour un build.

## Porte

Avant qu'une extraction serve à un build, la porte vérifie :

| Contrôle | Règle                                                                                                                                 | Refus                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Lisible  | DuckDB relit chaque fichier ; le nombre de lignes égale le manifeste                                                                  | `GATE_REJECTED` (`unreadable`)  |
| Schéma   | Au moins une colonne ; noms uniques après normalisation                                                                               | `GATE_REJECTED` (`schema`)      |
| Volume   | En mode `full`, pas de chute de plus de 50 % par rapport à la dernière extraction acceptée, sauf `accept_volume_drop` dans la demande | `GATE_REJECTED` (`volume_drop`) |
| Sensible | Les colonnes sensibles déclarées sont hachées                                                                                         | `GATE_REJECTED` (`sensitive`)   |

La porte refuse ce qui est illisible ou incohérent, pas ce qui déplaît au pack : une colonne liée qui disparaît fait échouer le build (`BINDING_COLUMN_MISSING`), pas le chargement. Une extraction refusée reste dans le lac avec `status = rejected`, pour le diagnostic.

## Silver et rejets

Le build exporte les modèles marqués `silver` du pack (staging et intermédiaires) et leurs rejets, sous le lot. Ils servent l'audit et l'export ; aucun build ne les relit.

Un rejet porte : la clé de la ligne, l'extraction d'origine, la règle (`required_null`, `cast_failed`, `duplicate_key`) et la valeur fautive si elle n'est pas sensible.

## Rétention

| Objet              | v1                                                                                                                                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bronze             | Tout est gardé jusqu'à R7 (volumes du wedge faibles). Ensuite, la purge de chaque nuit (`plane-admin purge`, [commandes](../../08-exploitation/README.md#plane-admin)) garde 90 jours d'extractions, plus la dernière acceptée de chaque mois et de chaque stream |
| Dépôts CSV         | Supprimés après chargement ; expirés à 7 jours s'ils ne sont jamais chargés                                                                                                                                                                                       |
| Silver et rejets   | Les 10 derniers lots par domaine                                                                                                                                                                                                                                  |
| Artefacts de build | 30 jours                                                                                                                                                                                                                                                          |

Une extraction épinglée par un lot `live` ou `prev` n'est jamais purgée. Les extractions d'une connexion supprimée partent toutes à la purge suivante, fins de mois comprises.
