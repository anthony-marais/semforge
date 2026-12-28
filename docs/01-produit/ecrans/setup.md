# Écran — Setup

`/dashboard/setup`. Parcours unique en sept étapes : Sources, Ontology, Domaine, Bind, Build, Check, Sign. Le stepper marque l’étape courante, les étapes faites, et les étapes bloquées. Next n’avance que si l’étape a le minimum utile : une source découverte, une ontologie proposée, un domaine retenu, un brouillon enregistré et Bronze chargé, un brouillon construit. Pas de faux « done » tant que des identités restent ouvertes.

Ontology vient juste après Sources. L’écran montre d’abord le modèle de connaissance du domaine retenu s’il existe, puis Domain Discovery et le mapping : graphe des schémas, domaines candidats, inspecteur. Discovery lit le catalogue `discover`. Si aucune source n’est découverte, un lien ramène à Sources. **Retenir ce domaine** compile l’ontologie, le canonique, dbt et Ossie du tenant. Il n’active pas un pack disque. Rien n’est publié.

L’étape Domaine liste les candidats et les domaines déjà retenus. La rétention est la seule porte d’activation.

Les anciennes URLs `/dashboard/sources`, `/dashboard/packs` et `/dashboard/domains` redirigent ici.

Check : file d’identités (recherche, filtre, noms, décision Same account / Narrower / Still open). Sans brouillon : CTA **Build draft**.

Bind : options de stream `connexion · stream`, aperçu 5 lignes avec valeurs hashées. Save draft, puis charger Bronze avant Construire.

Sign : hash complet, 2FA hors atelier, historique version / statut / hash. L’intégrateur lit qu’il faut demander à un owner ou un admin de signer. Rollback seulement s’il existe une version signée.

Le `reader` voit seulement la définition signée.

**Preuve** : un intégrateur enchaîne les étapes sans quitter Setup. L’ontologie se lit après connexion et découverte des sources, sans Bronze. Retenir un candidat ouvre un brouillon tenant. Bronze se charge avant de construire. Rien n’est publié sans signature.
