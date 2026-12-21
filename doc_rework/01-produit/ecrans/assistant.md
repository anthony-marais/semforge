# Assistant

Poser une question en français ou en anglais sur les métriques signées. La réponse cite toujours la métrique, sa version et le lot.

## Pour qui

Tous les membres. Un `reader` interroge le Gold en ligne ; owner, admin et integrator peuvent basculer sur le brouillon (bandeau « Draft »).

## Contenu

- Un champ de question et des suggestions tirées du jeu d'évaluation du pack (« Quel est le MRR de mars ? », « Pourquoi ce MRR diffère de Stripe ? »).
- La conversation de la session, gardée dans le navigateur ; rien n'est stocké côté control plane.
- Chaque réponse :
  - le texte ;
  - les citations en pastilles : `mrr@3 · lot du 26/11 06:02 · qualité ok` ;
  - un lien « See definition » vers la définition signée ;
  - si refus : la raison et ce que l'assistant sait faire à la place.

## Ce que l'assistant sait faire en v1

| Type       | Exemple                                 | Réponse                                                                                                   |
| ---------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Valeur     | « Quel est le MRR de mars ? »           | La valeur du mois, citée                                                                                  |
| Variation  | « Pourquoi le MRR a baissé en avril ? » | L'écart avec le mois précédent et la ventilation par plan ; la décomposition par mouvement arrive en v1.1 |
| Définition | « Pourquoi ce MRR diffère de Stripe ? » | Les choix signés qui expliquent l'écart, en clair                                                         |
| Refus      | « Quelle est notre LTV ? »              | « LTV is not a signed metric in this workspace », et la liste des métriques signées                       |

## Règles

- Une question ambiguë sur la période (« mars » sans année) prend le dernier mars disponible et le dit dans la réponse.
- Aucune réponse ne contient un nombre absent des résultats d'outils.
- Une métrique non signée n'est jamais lue par un `reader`, même si le pack la déclare.

## Critères d'acceptation

- Les cinq questions du jeu d'évaluation passent sur la recette ([évaluation](../../03-data-plane/assistant/evaluation.md)).
- Le temps de réponse reste sous 5 secondes avec le modèle local de l'atelier, sous 1 seconde en mode règles.
