# ADR 10 — L'assistant vit dans le plane ; le modèle ne voit jamais un chiffre

Statut : proposé.

## Contexte

Deux assistants coexistent : le chat générique du kit dans le control plane (crédits, historique `AiChat`) et l'assistant du plane (`assistant/ask.py`), qui route par mots-clés et rédige depuis le résultat de `query_metric`. Le second tient la règle « l'IA ne produit jamais un chiffre » ; le premier ne la tient pas. Le routage par mots-clés passe le jeu d'évaluation mais se casse sur les reformulations.

## Décision

- Un seul assistant, dans le plane : `POST /v1/assistant/ask`.
- Le modèle reçoit la question et le catalogue des métriques signées (noms, libellés, synonymes, dimensions, plage de mois disponible). Il rend une **intention structurée** : type (`value`, `change`, `definition`, `refuse`), métrique, période, filtres, ventilation. Sortie contrainte par un schéma JSON.
- Le code valide l'intention, appelle les outils (`list_metrics`, `get_definition`, `query_metric`) et **compose la réponse par gabarit** à partir des résultats.
- Le modèle ne voit jamais un résultat d'outil : aucun chiffre ne lui est envoyé, aucun chiffre ne peut en sortir.
- Sans modèle configuré, un routeur par règles produit la même intention (mode de l'atelier et de la CI).
- Modèle local par défaut, derrière une API compatible OpenAI (Ollama, vLLM). Un fournisseur externe demande l'accord explicite de l'organisation ; il ne reçoit que la question et le catalogue.

## Conséquences

- Le chat à crédits, `AiChat` et les crédits disparaissent du control plane.
- Les réponses sont moins « bavardes » qu'un texte libre : c'est voulu.
- Le jeu d'évaluation teste l'intention et la réponse composée ; il tourne en mode règles à chaque PR, avec le modèle chaque nuit.

## Revoir quand

Les gabarits ne suffisent plus à des questions de comparaison complexes : laisser le modèle reformuler un texte déjà composé, avec une vérification qui refuse tout nombre absent des résultats.
