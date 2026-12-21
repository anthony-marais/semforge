# Assistant (capacité `assistant`)

Répondre en français ou en anglais à une question sur les métriques signées, sans qu'aucun modèle ne voie ni n'écrive un chiffre. Décision : [ADR 10](../../02-architecture/decisions/adr-10-assistant-sans-chiffre.md). Écran : [assistant](../../01-produit/ecrans/assistant.md).

`POST /v1/assistant/ask` `{question, report_id?, target?}`

## Chemin d'une question

```mermaid
flowchart LR
  Q[Question] --> C[Catalogue<br/>métriques signées]
  C --> I{Intention}
  I -->|modèle local| M[Sortie JSON contrainte]
  I -->|pas de modèle,<br/>délai dépassé| R[Routeur par règles]
  M --> V[Validation]
  R --> V
  V --> T[Outils<br/>query_metric, définition]
  T --> G[Composition<br/>par gabarit]
  G --> A[Réponse citée]
```

1. **Catalogue** : métriques signées visibles par l'appelant (nom, libellé, synonymes, dimensions, mois disponibles). Avec `report_id`, réduit aux métriques du rapport.
2. **Intention** : le modèle reçoit la question et le catalogue, rien d'autre, et rend un objet conforme au schéma ci-dessous. Sans modèle, ou après 8 secondes, le routeur par règles rend le même objet.
3. **Validation** : métrique dans le catalogue, dimensions déclarées, période résolue. Une intention invalide devient un refus motivé.
4. **Outils** : appels internes aux services, avec les droits de l'appelant.
5. **Composition** : un gabarit par type et par langue écrit la réponse à partir des résultats ; les nombres sont formatés par le code.

## Intention

```json
{
	"kind": "value",
	"metric": "mrr",
	"period": { "year": null, "month": 3, "quarter": null },
	"compare": null,
	"group_by": [],
	"filters": {},
	"language": "fr",
	"refuse_reason": null
}
```

| Champ           | Valeurs                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `kind`          | `value`, `change`, `definition`, `refuse`                                                                                         |
| `period`        | Année, mois ou trimestre tels que dits ; le **code** résout : une année absente prend la dernière disponible et la réponse le dit |
| `compare`       | `previous_period` ou `null` ; implicite pour `change`                                                                             |
| `refuse_reason` | `unknown_metric`, `out_of_scope`, `ambiguous`                                                                                     |

## Outils

| Outil            | Sert à                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `list_metrics`   | Construire le catalogue                                                                        |
| `get_definition` | Répondre « pourquoi ce chiffre diffère » : paramètres signés et leur explication tirée du pack |
| `query_metric`   | Toute valeur                                                                                   |

## Gabarits (exemples en français)

| Type                      | Réponse composée                                                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                   | « Le MRR de mars 2026 est de 57 448,41 €. » + citation ; « (mars 2026 : le dernier mars disponible) » si l'année a été déduite                                                        |
| `change`                  | « Le MRR de juin 2026 est de 61 905,09 €, en baisse de 2 315,96 € (−3,6 %) par rapport à mai. Par plan : … » ; la décomposition par mouvement arrive en v1.1                          |
| `change`, prémisse fausse | « Le MRR d'avril 2026 n'a pas baissé : il est de 62 797,31 €, en hausse de 5 348,90 € (+9,3 %) par rapport à mars. » Le sens de la variation vient du résultat, jamais de la question |
| `definition`              | La liste des choix signés, chacun avec sa phrase d'explication du pack, puis « Le tableau de bord Stripe ne fait pas ces choix : … » quand le pack fournit la comparaison             |
| `refuse`                  | « LTV n'est pas une métrique signée de cet espace. Métriques signées : MRR, ARR, clients payants. »                                                                                   |

Chaque réponse rend `{text, intent, citations, refused, reason?}`. Les citations sont celles de `query_metric`.

## Modèle

| Variable               | Rôle                                                                             |
| ---------------------- | -------------------------------------------------------------------------------- |
| `ASSISTANT_MODEL_URL`  | API compatible OpenAI (Ollama, vLLM). Absente : mode règles                      |
| `ASSISTANT_MODEL_NAME` | Nom du modèle, par exemple un modèle de 7 à 8 milliards de paramètres en atelier |
| `ASSISTANT_TIMEOUT_S`  | 8 par défaut                                                                     |

- Le modèle tourne sur l'infrastructure du plane (atelier : poste ; hébergé : serveur Semforge UE). Un fournisseur externe est hors v1.
- Température 0, sortie contrainte par le schéma JSON de l'intention.
- Ni la question ni la réponse ne sont stockées. Le plane compte les questions (`tenant_usage.assistant_questions`) et trace le type d'intention et la métrique, pas le texte.
- Limite : 10 questions par minute et par tenant.

## Ce qui disparaît

- Le chat générique du control plane, son historique et les crédits d'IA.
- Le routage par mots-clés comme seul chemin : il reste comme repli et comme mode de la CI.

## Page

- [Évaluation](evaluation.md) : jeu de questions, reformulations, seuils, modes.
