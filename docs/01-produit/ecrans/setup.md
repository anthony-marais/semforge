# Écran — Setup

`/dashboard/setup`. Parcours unique en six étapes : Sources, Ontology, Pack, Bind, Check, Sign. Le stepper marque l’étape courante, les étapes faites, et les étapes bloquées. Next n’avance que si l’étape a le minimum utile : une source chargée, une ontologie proposée, un pack installé, un brouillon enregistré, un brouillon construit. Pas de faux « done » tant que des identités restent ouvertes.

Ontology montre le graphe des schémas, les titres de colonnes, et l’inspecteur du nœud sélectionné. Si Bronze est vide, un lien ramène à Sources. **Activate** ouvre Pack avec le candidat présélectionné. Il n’active pas le domaine.

Pack est un catalogue d’installation. **Install** active le domaine, ouvre le brouillon sur la version choisie, puis Bind. Le live signé ne bouge pas. Une seule porte d’activation.

Les anciennes URLs `/dashboard/sources`, `/dashboard/packs` et `/dashboard/domains` redirigent ici.

Check : file d’identités (recherche, filtre, noms, décision Same account / Narrower / Still open). Sans brouillon : CTA **Build draft**.

Bind : options de stream `connexion · stream`, aperçu 5 lignes avec valeurs hashées, paramètres MRR seulement pour `saas_revenue`. Save draft avant Next.

Sign : hash complet, 2FA hors atelier, historique version / statut / hash. L’intégrateur lit qu’il faut demander à un owner ou un admin de signer. Rollback seulement s’il existe une version signée.

Le `reader` voit seulement la définition signée.

**Preuve** : un intégrateur enchaîne les six étapes sans quitter Setup. Installer `saas_revenue` 1.1.0 ouvre un brouillon ; le live reste 1.0.0. Rien n’est publié sans signature.
