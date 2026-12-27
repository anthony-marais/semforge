# Usages V2

## Reporting

Dashboard, PDF, Power BI et tout outil BI lisent le Gold signé via le modèle Ossie ou les vues de lecture du pack. Le rapport ne recalcule pas. Un montant passe par `MetricFigure` et citation.

## LLM

Après signature, l’assistant lit le catalogue Ossie : métriques, dimensions, synonymes, `ai_context`. Il choisit une métrique et une période. `query_metric` lit le Gold. La réponse cite la version. Mode règles en repli.

## RAG

Quand une source est un texte, un ticket, un PDF ou une page, le RAG indexe les documents acceptés du tenant. Le LLM reçoit des extraits cités. Les contradictions entre documents restent visibles. Aucun montant ne sort de cette voie.

## Atelier

L’intégrateur inspecte et relance un brouillon. L’éditeur SQL du brouillon tenant reste `SELECT` / `WITH`. L’atelier ne publie pas. L’assistant d’atelier propose un diff YAML ou SQL ; un humain accepte.

## Hors usage

SQL libre du lecteur. Interrogation live des sources client. Chat générique hors pack. Montant inventé.
