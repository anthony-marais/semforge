# Packs, détection, liaisons

Registre sous `data-plane/packs/`. `RELEASED` liste les empreintes publiées : `saas_revenue` 1.0.0 et 1.1.0, plus le pack minimal `ops_health` 1.0.0 pour prouver le multi-packs.

Détection : signatures déclarées par le pack (indices de nom, synonymes, types). Score = colonnes requises trouvées / requises, +0,1 si le nom est un indice. Candidat si score ≥ 0,8. Exclusion `*_backup_*`, `tmp_*`, `stg_*`.

`GET /v1/domains/proposals`. Activation crée la définition v1 en brouillon. L’intégrateur saisit `annual_billed_months` et les taux.
