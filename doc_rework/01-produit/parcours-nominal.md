# Parcours nominal

De l'organisation vide au MRR signé, lu et cité. Chaque étape nomme l'écran, le rôle, l'appel au plane et ce qui prouve qu'elle a marché.

## Les étapes

| #   | Étape                                           | Rôle                | Écran                           | Appel plane                                                                    | Critère d'acceptation                                                                         |
| --- | ----------------------------------------------- | ------------------- | ------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| 1   | Créer l'organisation                            | owner               | Onboarding                      | `POST /v1/tenant`                                                              | L'organisation passe de `provisioning` à `ready` ; le préfixe de lac et le rôle Gold existent |
| 2   | Inviter le CFO (`admin`) et le board (`reader`) | owner               | Settings → Members              | —                                                                              | L'invité rejoint avec le bon rôle                                                             |
| 3   | Brancher la base applicative                    | integrator          | Sources → Connect               | `POST /v1/connections`, `POST /v1/connections/{id}/test`                       | Test vert ; le secret n'apparaît nulle part dans le control plane                             |
| 4   | Choisir les streams                             | integrator          | Source → Streams                | `POST /v1/connections/{id}/discover`, `PATCH /v1/connections/{id}`             | Les tables de bruit ne sont pas cochées par défaut                                            |
| 5   | Brancher Stripe                                 | integrator          | Sources → Connect               | idem                                                                           | Test vert avec une clé restreinte en lecture                                                  |
| 6   | Charger                                         | integrator          | Source → Load now               | `POST /v1/runs` (`load`)                                                       | Run `succeeded` ; l'aperçu montre les lignes, colonnes sensibles hachées                      |
| 7   | Voir la proposition                             | integrator          | Domains                         | `GET /v1/domains/proposals`                                                    | « Revenus SaaS » est proposé avec le stream retenu pour chaque entrée                         |
| 8   | Activer et lier                                 | integrator          | Domain → Bindings               | `PUT /v1/domains/saas_revenue`, puis `PUT /v1/domains/saas_revenue/definition` | Chaque entrée requise est liée ; les colonnes manquantes sont nommées                         |
| 9   | Construire le brouillon                         | integrator          | Domain → Draft                  | `POST /v1/runs` (`build`, `draft`)                                             | Tests verts ; chiffres du brouillon par mois                                                  |
| 10  | Relire les choix                                | admin               | Domain → Definition             | `PUT /v1/domains/saas_revenue/definition`                                      | Changer un choix puis reconstruire change le chiffre                                          |
| 11  | Signer                                          | admin               | Domain → Sign                   | `POST /v1/domains/saas_revenue/definition/sign`                                | Le brouillon devient en ligne ; version `n` ; audit écrit                                     |
| 12  | Planifier                                       | integrator          | Domain → Schedule               | `PUT /v1/domains/saas_revenue`                                                 | Le rafraîchissement quotidien tourne à l'heure dite                                           |
| 13  | Lire                                            | reader              | Home                            | `POST /v1/reports/signed_mrr/data`                                             | MRR, ARR, clients payants ; chaque visuel cite `métrique@version` et la fraîcheur             |
| 14  | Demander                                        | reader              | Assistant                       | `POST /v1/assistant/ask`                                                       | « Quel est le MRR de mars ? » donne la valeur de l'oracle, citée `mrr@n`                      |
| 15  | Exporter                                        | reader / integrator | Report → PDF, Domain → Power BI | `GET /v1/exports/pbip`                                                         | PDF avec citations en pied de page ; PBIP sans montant ni secret                              |
| 16  | Changer une règle plus tard                     | admin               | Domain → Definition             | brouillon, build `draft`, signature                                            | Version `n+1` en ligne ; `n` reste consultable ; retour arrière possible                      |

## Séquence de la signature

```mermaid
sequenceDiagram
    actor I as Intégrateur
    actor A as CFO (admin)
    participant CP as Control plane
    participant P as Data plane
    I->>CP: Construire le brouillon
    CP->>P: POST /v1/runs {kind: build, domain, target: draft}
    P-->>CP: 202 run_id
    P->>P: dbt build, tests, publication dans g_<tenant>__saas_revenue__draft
    P-->>CP: événement build.published (draft)
    A->>CP: Relire les chiffres et les choix
    CP->>P: POST /v1/metrics/query {target: draft}
    A->>CP: Signer (empreinte affichée)
    CP->>P: POST /v1/domains/saas_revenue/definition/sign {content_hash}
    P->>P: Vérifie empreinte + lot brouillon vert, bascule draft → live
    P-->>CP: 200 {version, gold_batch_id}
    CP->>CP: AuditEvent « définition signée »
    P-->>CP: événement definition.signed
```

## Ce qui n'est pas dans le parcours v1

- Rapprocher Stripe et le CRM (v1.1, avec HubSpot).
- Afficher l'écart avec le tableur du CFO choix par choix (v1.1).
- Recevoir le rapport par courriel après chaque rafraîchissement (v1.1).
