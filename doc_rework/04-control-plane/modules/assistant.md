# Assistant

Routeur `assistant`. Écran [assistant](../../01-produit/ecrans/assistant.md). Le control plane relaie la question au plane et affiche la réponse composée ; il ne parle à aucun modèle.

## Procédures

| Procédure     | Appel au plane                                                      | Rôle                                             |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------------ |
| `ask`         | `POST /v1/assistant/ask` `{question, report_id?, target?}`          | reader ; `target: draft` pour integrator et plus |
| `suggestions` | `GET /v1/packs` (champ `suggestions` des packs des domaines signés) | reader                                           |

## Règles

- La conversation vit dans `sessionStorage` du navigateur ; rien n'est stocké côté control plane.
- Les citations de la réponse s'affichent avec `MetricFigure` ; le texte est affiché tel quel, sans réécriture.
- Depuis un rapport, **Ask about this report** ouvre l'assistant avec `report_id`.
- `429 RATE_LIMITED` : « Too many questions, try again in a minute ».

## Tests

- Le routeur ne transmet ni l'historique de conversation ni d'autre contexte que la question, le rapport et la cible.
- Un refus s'affiche avec sa raison et la liste des métriques signées.
