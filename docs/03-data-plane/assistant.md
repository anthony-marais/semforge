# Assistant

Question → catalogue Ossie signé (`ai_context`, synonymes, dimensions) → intention (modèle si `ASSISTANT_MODEL_URL`, sinon règles) → `query_metric` → gabarit cité.

Le modèle ne voit que le catalogue signé. Il ne voit pas le Bronze. Le code lit le chiffre. Citation obligatoire.

La réponse porte `{text, intent, citations, refused, dossier, mode}`.

Mode règles obligatoire en CI. `make eval-assistant` à 100 % sur les questions principales. `/api/ai/chat` hérité répond 410.

`make up-assistant` démarre Ollama. `ASSISTANT_MODEL_URL` classe l’intention sur le modèle signé. `DISCOVERY_MODEL_URL` nomme les domaines Discovery en brouillon. Sans URL, Discovery reste déterministe.
