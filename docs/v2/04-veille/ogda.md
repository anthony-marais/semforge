# OGDA

Source : [github.com/HKUST-KnowComp/OGDA](https://github.com/HKUST-KnowComp/OGDA). Papier arXiv:2611.12114, novembre 2026. ~42 étoiles. Pas de licence déclarée sur le dépôt.

## Ce qu’il fait

Construit une ontologie d’un lac de fichiers : O = (D, Σ, C, L). Proposeur + vérificateur. Construction aveugle aux questions. Concepts et liens = guidage, pas faits vérifiés. Export Ossie : `semantic_model.yaml`, `ontology.yaml`, `mapping.yaml`. Commandes `build`, `search`, `ask`. Linux Landlock + seccomp.

## Décision V2

Meilleur proposeur de la veille. Concepts de construction seulement. L’agent `ask` calcule une réponse : hors invariant 4. Pas de dépendance : recherche, licence absente, lac de fichiers.

## À reprendre

Proposeur / vérificateur. Claims typés. Construction avant toute question. Grouper par layout. Export Ossie. Grounding : n’agir que sur le modèle retenu.

## À laisser

`ask`. Copie du lac comme runtime. Sandbox Linux comme prérequis produit. Concepts non vérifiés publiés comme faits.
