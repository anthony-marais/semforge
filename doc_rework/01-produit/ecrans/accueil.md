# Accueil (Home)

La page d'arrivée. Avant la première signature, elle guide la mise en route. Après, elle montre le rapport signé par défaut.

## Pour qui

Tous les membres. Le contenu dépend de l'état du tenant et du rôle.

## Avant la première signature

**owner, admin, integrator** : une liste de cinq étapes, chacune avec son état lu dans `GET /v1/status` et un bouton vers l'écran qui la fait avancer.

| Étape             | Faite quand                                                | Bouton               |
| ----------------- | ---------------------------------------------------------- | -------------------- |
| Connect a source  | Une connexion au test vert                                 | Sources → Connect    |
| Load data         | Un chargement `succeeded`                                  | Source → Load now    |
| Activate a domain | Une activation dont toutes les entrées requises sont liées | Domains              |
| Build the draft   | Un lot brouillon vert                                      | Domain → Build draft |
| Sign              | Une définition signée                                      | Domain → Sign        |

**reader** : « Your figures are being prepared. You'll be notified when they are signed. » Pas de chiffre.

## Après la première signature

- Le rapport `signed_mrr` (voir [Rapports](rapports.md)), en pleine page.
- Au-dessus, un bandeau seulement s'il y a quelque chose à dire :
  - le dernier rafraîchissement a échoué : « Figures from the batch of 25/11 06:02. Last refresh failed. » (owner, admin, integrator : lien vers le run) ;
  - un brouillon plus récent que la version signée attend une signature (owner, admin).
- Si plusieurs domaines sont un jour signés, un sélecteur de rapport ; en v1, un seul.

## Critères d'acceptation

- Un `reader` ne voit jamais un chiffre de brouillon, même via l'URL du rapport.
- La liste d'étapes reflète l'état réel du plane après chaque action, sans recharger la page.
- Le bandeau d'échec disparaît au prochain rafraîchissement réussi.
- Plane indisponible : la page affiche le dernier état connu et l'heure du dernier contact, sans erreur bloquante.
