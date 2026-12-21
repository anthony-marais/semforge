<p align="center">
  <img src="graphisme/linkedin/banniere.png" alt="Semforge — Data products with semantics you own." width="100%">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/marque/lockup-couleur-sombre.svg">
    <img src="public/marque/lockup-couleur.svg" alt="Semforge" width="220">
  </picture>
</p>

# Semforge

**Projet en cours de développement.** Semforge tourne en local, avec une recette de bout en bout. Ce n’est pas encore un produit fini, ni un déploiement client.

Semforge est une plateforme data. Elle sert quand plusieurs sources racontent la même activité, et que les chiffres ne concordent pas. La facturation dit une chose, la base produit une autre, le CRM encore une autre. Semforge relie ces sources, fixe une définition métier, et ne publie un indicateur qu’après signature.

Aujourd’hui, la première activation est le pack revenus SaaS. Un éditeur branche Postgres, Stripe, HubSpot ou un CSV. Semforge calcule notamment le MRR selon des choix écrits. Le tableau de bord, le PDF, Power BI et l’assistant lisent ensuite la même version.

## Ce que fait Semforge

1. **Connecter les sources.** Postgres, Stripe, HubSpot et CSV. HubSpot sert surtout à rapprocher les sociétés.
2. **Relier les domaines métier.** Les données brutes sont copiées, puis transformées jusqu’à un modèle lisible.
3. **Fixer le sens des chiffres.** Une ontologie métier décrit les concepts, les dimensions et les métriques. Les règles de calcul sont écrites, versionnées, puis signées.
4. **Publier seulement après signature.** Un brouillon peut être comparé au chiffre déjà en ligne. Rien n’est publié sans cette signature.
5. **Lire un chiffre cité.** Chaque montant indique sa définition, sa version, sa fraîcheur et sa qualité. On peut remonter jusqu’à la source.

## Où se trouve l’IA

L’assistant sert à poser une question en langage courant, par exemple le MRR d’un mois donné.

Le modèle de langage **ne calcule pas** le chiffre. Il comprend la question. Le code lit ensuite le montant déjà signé, et compose la réponse. Si le chiffre ne peut pas être cité avec sa définition, sa version et sa qualité, l’assistant s’arrête.

Un modèle local peut être branché. Un mode règles reste disponible, y compris pour les tests.

## État actuel

Ce dépôt montre une plateforme en construction :

- le parcours sources → construction → signature → lecture fonctionne en atelier ;
- la recette de référence reste signée en `saas_revenue` 1.0.0 ;
- le pack 1.1.0 s’ouvre en brouillon ; mouvements et NRR n’apparaissent en lecture live qu’après une signature 1.1.0 ;
- un seul pack est publié ;
- il n’y a pas encore de MRR signé chez un vrai client.

Hors périmètre pour l’instant : LTV, CAC, SQL libre pour les lecteurs, facturation Semforge, autres packs métier.

## Stack

| Couche      | Technologies                                                       |
| ----------- | ------------------------------------------------------------------ |
| Application | TanStack Start, React 19, tRPC, Prisma, Better Auth                |
| Data plane  | Python 3.12, FastAPI, Parquet, dbt, DuckDB, Postgres, SeaweedFS    |
| Sources     | Postgres, Stripe, HubSpot, CSV                                     |
| Assistant   | Modèle local optionnel, mode règles, lecture des métriques signées |

## Démarrer en local

Prérequis : Docker, Node.js 22, Python 3.12, `uv`.

```bash
make up
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000). Les identifiants d’atelier restent dans le seed local.

La recette charge une entreprise fictive, construit, signe, puis vérifie le MRR contre un oracle calculé hors pipeline :

```bash
make recette
```

Détail : [examples/editeur-saas](examples/editeur-saas/README.md).

## Écrans

Accueil, Sources, Packs, Domaines, Atelier, Catalogue, Suivi, Rapports, Assistant.

Un lecteur voit l’accueil, le catalogue, les rapports, l’assistant et le domaine signé. Les sources, les brouillons et l’atelier restent réservés à l’intégrateur, à l’admin et au owner.

## Marque

<p align="center">
  <img src="public/icon-512.png" alt="Symbole Semforge" width="96">
</p>

Le logo est un lockup : quatre barres, dont la dernière porte l’éclat, plus le mot Semforge. Les fichiers maîtres sont dans [`graphisme/`](graphisme/systeme.md).

| Fichier                                                                              | Usage                                  |
| ------------------------------------------------------------------------------------ | -------------------------------------- |
| [`public/marque/lockup-couleur.svg`](public/marque/lockup-couleur.svg)               | Lockup sur fond clair                  |
| [`public/marque/lockup-couleur-sombre.svg`](public/marque/lockup-couleur-sombre.svg) | Lockup sur fond sombre                 |
| [`public/icon-512.png`](public/icon-512.png)                                         | Symbole, fond `#101013`                |
| [`public/favicon.svg`](public/favicon.svg)                                           | Favicon                                |
| [`graphisme/linkedin/banniere.png`](graphisme/linkedin/banniere.png)                 | Bannière                               |
| [`graphisme/planches/usage.png`](graphisme/planches/usage.png)                       | Planche d’usage, fonds clair et sombre |

<p align="center">
  <img src="graphisme/planches/usage.png" alt="Planche d’usage Semforge, fonds sombre et clair" width="100%">
</p>

## Documentation

| Document                                                               | Contenu                          |
| ---------------------------------------------------------------------- | -------------------------------- |
| [docs/README.md](docs/README.md)                                       | Promesse, pile, ordre de lecture |
| [docs/structure-et-methodologie.md](docs/structure-et-methodologie.md) | Architecture et méthode          |
| [docs/connecteur.md](docs/connecteur.md)                               | Contrat des connecteurs          |
| [docs/pack.md](docs/pack.md)                                           | Format d’un pack métier          |
| [examples/editeur-saas](examples/editeur-saas/README.md)               | Recette éditeur SaaS             |

## Commandes

| Commande            | Rôle                                             |
| ------------------- | ------------------------------------------------ |
| `make up`           | Démarre les services d’atelier                   |
| `make recette`      | Va d’un tenant vide au MRR signé égal à l’oracle |
| `npm run dev`       | Démarre l’application                            |
| `npm run lint`      | Oxlint                                           |
| `npm run typecheck` | Vérification des types                           |

## Licence

Voir [LICENSE](./LICENSE). Le code est publié pour être lu. Tous droits réservés.
