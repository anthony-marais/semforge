# Lecture et exports

Routeur `reports`, route `api/exports/pbip`. Écrans [accueil](../../01-produit/ecrans/accueil.md), [rapports](../../01-produit/ecrans/rapports.md), page d'impression.

## Procédures

| Procédure       | Appel au plane                                                        | Rôle                                             |
| --------------- | --------------------------------------------------------------------- | ------------------------------------------------ |
| `home`          | `GET /v1/status` + `POST /v1/reports/{id}/data` du rapport par défaut | reader                                           |
| `list`          | `GET /v1/reports`                                                     | reader                                           |
| `data`          | `POST /v1/reports/{id}/data`                                          | reader ; `target: draft` pour integrator et plus |
| `biCredentials` | `POST /v1/exports/bi-credentials`                                     | admin, sans usurpation                           |

`GET /api/exports/pbip?org=<slug>&domain=<d>` : vérifie la session et le rôle (`integrator`), puis relaie le zip du plane en flux.

## Affichage d'un chiffre

`MetricFigure` reçoit `{value, unit, format, citation}` :

- formate la chaîne décimale selon la langue de l'utilisateur (`Intl.NumberFormat` sur la chaîne, sans passer par un flottant pour les montants : la chaîne est découpée en partie entière et décimale) ;
- affiche la citation en pastille (`mrr@3 · lot du 26/11 06:02 · qualité ok`) ;
- affiche « Draft — not signed » si la citation vient d'un brouillon.

Les graphiques (Recharts) reçoivent des nombres pour tracer, jamais pour afficher : les étiquettes et infobulles passent par `MetricFigure`.

## PDF

Page `o/[slug]/reports/[id]/print?period=…&filters=…` : rendu serveur, mise en page A4 (CSS `@page`), un visuel par bloc, citations et fraîcheur en pied de page, ouverture automatique de l'impression. Aucun PDF n'est stocké.

## Identifiants Power BI

L'onglet Power BI du domaine montre l'hôte, le port, la base, l'utilisateur. **Generate password** appelle `biCredentials`, affiche le mot de passe une fois avec un bouton de copie, écrit l'audit. Le mot de passe n'est jamais stocké dans le control plane.

## Tests

- Le KPI MRR de mars 2025 de la recette égale l'oracle au centime (e2e).
- Un `reader` qui force `target=draft` reçoit `FORBIDDEN`.
- `MetricFigure` affiche `1234567.89` en `1 234 567,89 €` (fr) et `€1,234,567.89` (en) sans perte, y compris pour `0.10`.
