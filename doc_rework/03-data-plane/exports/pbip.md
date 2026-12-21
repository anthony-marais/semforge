# PBIP

Un projet Power BI (format PBIP, texte) qui lit le Gold en ligne du tenant avec les mesures signées. Il ne contient ni chiffre ni mot de passe. Reprend `pbip/compile.py` (420 lignes).

## Contenu de l'archive

```text
signed_mrr.pbip
signed_mrr.SemanticModel/
  definition.pbism
  definition/
    model.tmdl
    tables/dim_month.tmdl
    tables/dim_account.tmdl
    tables/fact_mrr_month.tmdl      colonnes, partition en import, mesures
    relationships.tmdl
signed_mrr.Report/
  definition.pbir
  report.json                        pages et visuels tirés du rapport du pack
README.txt                           connexion, version citée, mesures omises
```

## Connexion

- Partitions en mode import : requête M `PostgreSQL.Database("<hôte>:<port>", "<base>")`, puis schéma `g_<tenant>__<domain>` et table.
- L'hôte, le port et la base viennent de la configuration du plane (`BI_PUBLIC_HOST`, `BI_PUBLIC_PORT`, `BI_DATABASE`).
- L'utilisateur saisit dans Power BI le compte `g_<tenant>_bi` et son mot de passe, obtenus par `POST /v1/exports/bi-credentials` (owner ou admin). Renouveler le mot de passe coupe l'ancien.
- En hébergé, Postgres n'accepte de l'extérieur que les rôles `g_*_bi`, en TLS, 5 connexions au plus par rôle, `statement_timeout` 60 s.

## Mesures

Une mesure par métrique signée du domaine, nommée par son libellé, avec la description et `mrr@3` dans les métadonnées. Le compilateur ne traduit que des formes connues :

| Expression Ossie                                       | DAX                                              |
| ------------------------------------------------------ | ------------------------------------------------ |
| `COALESCE(SUM(fact.x), 0)`                             | `SUM(fact[x]) + 0`                               |
| `ROUND(COALESCE(SUM(fact.x), 0), 2) * 12`              | `ROUND(SUM(fact[x]) + 0, 2) * 12`                |
| `COUNT(*)`                                             | `COUNTROWS(fact)`                                |
| `COUNT(DISTINCT CASE WHEN fact.y > 0 THEN fact.k END)` | `CALCULATE(DISTINCTCOUNT(fact[k]), fact[y] > 0)` |

Arrondi : la mesure enveloppe le résultat dans `ROUND(…, n)` selon le `format` de la métrique, comme le moteur ([Ossie](../../06-contrats/ossie-sous-ensemble.md#extension-semforge)). Les relations du modèle viennent des `relationships` Ossie.

Agrégation dans le temps `last` (stock) : la mesure prend le dernier mois du contexte.

```dax
VAR last_month = MAX ( dim_month[month] )
RETURN CALCULATE ( <mesure de base>, dim_month[month] = last_month )
```

Une métrique sans traduction est omise et nommée dans `README.txt`. Le compilateur n'écrit jamais d'autre DAX.

## Règles

- Mêmes entrées, mêmes fichiers, octet pour octet : identifiants dérivés des noms (UUID v5), ordre stable.
- Aucun secret : le compilateur refuse une sortie qui contient `://`, `password`, `pwd=` ou `@` hors des adresses de schéma JSON.
- Aucun chiffre du Gold : la sortie ne dépend que du pack, de la définition et de la configuration.

## Tests

- Fichiers de référence par pack (instantanés), comparés en CI.
- Vérification d'absence de secret et de nombre tiré des données.
- À chaque version du pack, une vérification manuelle dans Power BI Desktop sur la recette : les cartes MRR et ARR de mars 2025 égalent l'oracle. Elle est notée dans la checklist de version ([recette](../../07-qualite/recette-editeur-saas.md)).
