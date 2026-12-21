# Rapports et exports (capacité `exports`)

Servir les rapports du pack avec leurs chiffres cités, et produire le PBIP. Le PDF est rendu par le control plane à partir des mêmes données.

## Rapports

Un rapport est un fichier JSON du pack (`packs/<pack>/<version>/reports/*.json`), au format du [contrat de rapport](../../06-contrats/rapport-json.md). Il ne contient aucun chiffre : des visuels qui nomment une métrique, une dimension, un format.

| Route                                                     | Fait                                                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `GET /v1/reports`                                         | Rapports des domaines visibles : pour un `reader`, ceux des domaines signés ; pour les autres, aussi ceux d'un brouillon |
| `POST /v1/reports/{id}/data` `{period, filters, target?}` | Pour chaque visuel, une demande `query_metric` ; rend `{report, visuals: [{id, result}]}`                                |

Règles :

- au plus 12 visuels par rapport ; les demandes passent dans la même transaction en lecture seule, donc sur le même lot ;
- les filtres du rapport s'appliquent aux visuels qui ont la dimension ; les autres les ignorent et le disent (`filters_ignored`) ;
- un visuel en erreur rend son code d'erreur ; les autres s'affichent.

## PDF

Rendu par le control plane : une page d'impression du rapport (`/o/[slug]/reports/[id]/print`), mise en page A4, citations et fraîcheur en pied de page, ouverte par l'impression du navigateur. Aucune bibliothèque PDF côté serveur en v1.

**À trancher en R11** : le rendu serveur (Chromium sans tête ou bibliothèque PDF) quand l'abonnement par courriel demandera une pièce jointe.

## PBIP

`GET /v1/exports/pbip?domain=…` et `POST /v1/exports/bi-credentials` : [PBIP](pbip.md).

## Ce qui disparaît

- L'aperçu brut des tables Gold (`GET /v1/lake/tables/preview`) : les rapports montrent le Gold, le lignage le décrit.
- Les rapports écrits à la main dans le control plane : un rapport vient du pack.
