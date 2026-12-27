# Promesse V2

Semforge est une plateforme data horizontale. Une entreprise, une startup ou une autre organisation arrive, quel que soit son domaine. Elle connecte ses logiciels internes, ses bases et ses fichiers. Semforge propose les domaines métier que ces sources permettent, construit un médaillon, et publie des modèles sémantiques Apache Ossie signés. Les LLM et les outils de reporting lisent ces modèles.

## Parcours

1. L’organisation ouvre un tenant isolé.
2. Elle branche le plus de sources possible.
3. Un moteur d’ontologie trouve termes, clés et liaisons, puis propose des packs ou domaines.
4. Un humain active un pack et ses liaisons.
5. dbt construit le médaillon : Bronze, Silver, Gold. Un RAG s’ajoute seulement si une source documentaire l’exige.
6. Le Gold porte un modèle Ossie : datasets, métriques, dimensions.
7. Un responsable signe. Rien de sémantique n’est publié sans signature.
8. Le reporting lit le modèle Gold. Le LLM choisit une métrique ; le code lit le Gold et cite la version.

## Deux sorties, un Gold

Les LLM et les outils de reporting lisent le même modèle sémantique signé. Le reporting n’a pas besoin du LLM. Le LLM n’a pas besoin de recalculer le pack. Le RAG répond sur des documents. Il ne remplace pas une métrique.

## Preuve de la promesse

Un lecteur suit ce dossier sans ouvrir le chat. Chaque chiffre destiné à un écran, un rapport ou un LLM sort du modèle Ossie signé, lu sur le Gold, avec citation.
