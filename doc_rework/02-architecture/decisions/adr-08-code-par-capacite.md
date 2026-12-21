# ADR 08 — Le code du plane se range par capacité

Statut : proposé. Remplace l'ADR 0005.

## Contexte

Le plane actuel combine des couches Clean Architecture (`domain`, `application`, `infrastructure`, `api`, contrôlées par import-linter) et des paquets hérités rangés par technique (`bronze`, `silver`, `gold`, `lake`, `meta`, `pipeline`, `semantics`, `serving`, `transformation`). Pour suivre une fonction, on traverse cinq ou six dossiers ; des modules de réexport maintiennent les anciens chemins.

## Décision

- Un paquet par capacité : `tenants`, `connections`, `extract`, `runs`, `packs`, `build`, `semantic`, `assistant`, `exports`, `status`, `install`, plus `core` pour le transversal.
- Dans chaque capacité, trois fichiers au plus pour commencer :
  - `api.py` : le routeur FastAPI, validation d'entrée, droits ;
  - `service.py` : les cas d'usage, sans FastAPI ni SQL brut ;
  - `store.py` : les requêtes SQL de la capacité, filtrées par tenant.
- Règles d'import (import-linter) :
  - une capacité n'importe pas le `store` d'une autre ; elle appelle son `service` ;
  - `core` n'importe aucune capacité ;
  - seul `api.py` importe FastAPI.

## Conséquences

- Une fonction se lit dans un dossier.
- Pas de ports et adaptateurs partout : une interface n'existe que s'il y a deux implémentations réelles (stockage S3 et local pour les tests, modèle de l'assistant et mode règles).
- Les tests unitaires visent les `service`, avec un `store` réel sur Postgres de test ou un stockage local.

## Revoir quand

Une capacité dépasse ~1 500 lignes : la découper en sous-capacités, pas en couches.
