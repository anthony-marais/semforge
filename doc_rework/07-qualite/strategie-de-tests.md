# Stratégie de tests

## Règles d'écriture

1. Un test vérifie un comportement nommé dans ces docs : une route, un code d'erreur, une règle du pack, une ligne du parcours. Pas de test d'implémentation (« appelle telle fonction »).
2. Horloge figée, graine fixe, aucun `sleep` : on attend un état (une boucle courte avec délai maximal), jamais une durée.
3. Les unitaires n'ouvrent pas de réseau ; les intégrations utilisent de vrais services en conteneurs, jamais un faux Postgres.
4. Une donnée de test vient d'une fabrique (`factories.py`, `tests/factories.ts`) ou des fixtures d'un pack ; pas de copie de lignes à la main dans chaque test.
5. Un test qui échoue au hasard est réparé ou supprimé dans la semaine ; il ne passe pas en « réessayer ».
6. Pas d'objectif de couverture en pourcentage. Les obligations sont listées plus bas.

## Emplacement

```text
data-plane/tests/
├── unit/               par capacité : connections/, runs/, build/, semantic/…
├── integration/        API de bout en bout, sur Postgres et SeaweedFS
├── packs/              dbt build de chaque pack sur ses fixtures
├── attack/             la suite d'attaque
└── factories.py
data-plane/packs/<pack>/<version>/fixtures/    fixtures et attendus du pack
control-plane/tests/    Vitest
├── unit/               routeurs, formatage, notifications, route d'événements
└── contract/           la suite jouée contre le faux plane et le vrai
control-plane/e2e/      Playwright : parcours nominal sur la recette
recette/editeur-saas/   générateur, oracles, vérification
```

## Obligations

| Chose                         | Test obligatoire                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| Route du plane                | Un cas nominal, un refus de droit, un tenant étranger (`404`)                                |
| Code d'erreur                 | Un test qui le provoque ; un message dans `messages/en.json` et `fr.json`                    |
| Option d'un paramètre de pack | Un attendu dans les fixtures du pack                                                         |
| Test dbt bloquant             | Une fixture qui le fait échouer et vérifie que rien n'est publié                             |
| Événement                     | Émis dans la même transaction que l'état (test d'intégration) ; reçu une seule fois côté app |
| Procédure tRPC                | Un refus de rôle ; les écritures passent par l'audit                                         |
| Écran                         | Pas de test unitaire de rendu ; le parcours Playwright couvre les écrans du parcours nominal |
| Migration                     | Montée sur une base vide et sur la base de la veille (intégration)                           |

## Ce qui ne se teste pas en CI

- Le modèle de langage réel : son évaluation tourne la nuit et n'empêche pas une fusion ([évaluation](../03-data-plane/assistant/evaluation.md)).
- Power BI Desktop : vérification manuelle à chaque version de pack.
- Les sources réelles des clients : la recette les remplace ; un client pilote passe par l'[installation](../08-exploitation/installation.md).

## Tests repris de l'ancien dépôt

Les tests qui protègent un comportement gardé sont portés, réécrits contre la nouvelle API, avec le même nom de cas quand c'est possible : jeton et isolation (`test_jwt_attack.py`, `test_tenant_isolation.py`), file (`test_plane_meta_worker.py`, `test_domain_build_queue.py`), barrière Bronze (`test_bronze_gate.py`), retour arrière (`test_gold_rollback.py`), MRR et devises (`test_saas_mrr.py`, `test_metric_currency.py`), moteur (`test_metric_engine_r11.py`), assistant (`test_assistant_mrr.py`), PBIP (`test_pbip.py`), détection (`test_detect_corpus.py`, `test_detect_score.py`), placements (`test_placement.py`, `test_deploy_checks.py`). Ceux des chemins retirés (Iceberg, Silver incrémental, SeaTunnel, ODCS, paquets de packs signés) ne sont pas portés. Liste complète : [correspondance](../09-plan-de-reconstruction/correspondance.md#tests).
