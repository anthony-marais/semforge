# ADR 09 — Le nouveau dépôt ne contient que l'app

Statut : proposé. Tranche la question laissée ouverte par `docs/02-architecture/decision-site-app-split.md`.

## Contexte

L'app actuelle embarque le site marketing (pages, blog, documentation publique, `llms.txt`, images OG) : environ 17 000 lignes, des dépendances de contenu, et des routes publiques à côté des routes authentifiées. La décision de séparer avait été reportée après le pilote. Une reconstruction est le moment où séparer ne coûte rien.

## Décision

- Le nouveau dépôt ne contient que l'app authentifiée, servie sur `app.semforge.eu`.
- Le site marketing reste dans l'ancien dépôt, gelé, sur `semforge.eu`. Il pointe vers l'app pour l'inscription et la connexion.
- Le site sera refait à part, avec son propre cycle, quand le message du wedge sera validé par les entretiens.

## Conséquences

- L'app n'a ni contenu, ni SEO, ni i18n de contenu : seulement des libellés d'interface.
- Deux déploiements à garder cohérents sur les liens d'inscription.
- Les cookies de session sont posés par l'app seule, sur son domaine.

## Revoir quand

Jamais pour la séparation. La technologie du futur site est libre.
