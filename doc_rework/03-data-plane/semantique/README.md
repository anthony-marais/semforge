# Sémantique (capacité `semantic`)

Ce qui fait qu'un chiffre est **le** chiffre : une métrique écrite en Ossie par le pack, réglée par une définition signée, compilée en SQL par un moteur maison, lue par une seule fonction, `query_metric`.

## Les pièces

| Pièce                                                                     | Où                                            | Qui l'écrit                               |
| ------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------- |
| Métriques Ossie (expressions, datasets, relations, dimensions)            | `packs/<pack>/<version>/metrics/*.ossie.yaml` | Nous, dans le pack                        |
| Définition (liaisons, paramètres, libellés et descriptions des métriques) | `plane.definitions`                           | Le tenant ; un owner ou un admin la signe |
| Moteur (Ossie → SQL Postgres)                                             | `semantic/engine.py`                          | Nous                                      |
| `query_metric`                                                            | `semantic/query.py`                           | Nous ; seule fonction qui rend un chiffre |

Le tenant ne modifie jamais une expression : il choisit des paramètres que les modèles dbt appliquent en amont. Les expressions Ossie restent courtes (`SUM`, `COUNT`) parce que la règle métier est déjà dans le Gold.

## Ossie, ce qu'on en garde

Le sous-ensemble accepté est un contrat ([Ossie, sous-ensemble](../../06-contrats/ossie-sous-ensemble.md)). En bref :

- datasets (une table de faits Gold, des dimensions Gold), relations simples fait → dimension, lues par le PBIP seulement ;
- métriques à expression `ANSI_SQL` ;
- extension `Semforge` sur chaque métrique : format, unité, dimension de temps, agrégation dans le temps (`sum` ou `last`), dimensions de ventilation permises ;
- `ai_context` : synonymes et consignes pour l'assistant.

## Le moteur maison

Il compile une demande (métrique, période, grain, ventilation, filtres) en une requête Postgres sur le schéma Gold visé.

1. Charger la métrique depuis le pack, à la version de la définition du lot lu.
2. Vérifier la demande : grain permis, dimensions déclarées, filtres `eq` ou `in` seulement.
3. Écrire `FROM <schéma>.<fait> AS fact`, sans jointure : une dimension permise est une colonne du fait, recopiée au build depuis sa table de dimension (comme le moteur actuel, qui ne joint pas).
4. Borner la période sur la dimension de temps (`month BETWEEN $from AND $to`).
5. Agréger par mois, puis, si le grain est plus large :
   - `sum` : somme des mois du trimestre ou de l'année (un flux, comme un nouveau MRR) ;
   - `last` : valeur du dernier mois de la période (un stock, comme le MRR ou l'ARR).
6. Arrondir une fois, au centime pour une monnaie, à l'unité pour un compte.
7. Comparaison (période précédente, ou Gold signé en regard du brouillon) : une seconde requête de même forme ; l'écart est calculé en décimal par le moteur.

### Périmètre

| Accepté                                                                                                                                          | Refusé (`OUT_OF_PERIMETER`)                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `SUM`, `COUNT`, `COUNT(DISTINCT …)`, `MIN`, `MAX`, `AVG`, `COALESCE`, `ROUND`, `CASE`, `FILTER (WHERE …)`, arithmétique, conversions `::numeric` | Fenêtres, sous-requêtes, `JOIN` écrit, `UNION`, CTE, tout DDL ou DML, commentaires, `;` |
| Filtres d'égalité ou d'appartenance sur une dimension déclarée                                                                                   | Filtres de plage, `LIKE`, expressions libres                                            |
| Grains `month`, `quarter`, `year`, `total` (`day`, `week` si la dimension de temps est journalière)                                              | Autres grains                                                                           |

Le contrôle est un analyseur par expressions régulières (repris de `semantic/perimeter.py`). Les expressions venant seulement des packs, écrits et relus par nous, il sert de garde-fou contre nos propres erreurs : il tourne au chargement du registre et dans la CI, et de nouveau à la compilation.

Au-delà de ce périmètre, on n'agrandit pas le compilateur : on évalue un moteur externe ([ADR 0003 actuel](../../../docs/adr/0003-metric-engine-perimetre-maison.md), repris tel quel).

## Version citée

Un chiffre cite `<métrique>@<version de définition>`, par exemple `mrr@3`. La version de définition change à chaque signature ; elle couvre le pack, les liaisons et les paramètres. La version du pack figure dans la définition, pas dans la citation.

## Pages

- [Définition et signature](definition-et-signature.md) : contenu, empreinte, cycle de vie, signature, versions.
- [query_metric](query-metric.md) : demande, réponse, citations, règles, erreurs.
