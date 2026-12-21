# Rôles

Deux niveaux.

## Plateforme (`user.role`)

- `user` : compte normal
- `admin` : admin plateforme (utilisateurs, organisations, planes, audit, usurpation)

## Organisation (`member.role`)

| Rôle         | Signe | Setup / Build | Lit le MRR signé | Voit brouillon et Build |
| ------------ | ----- | ------------- | ---------------- | ----------------------- |
| `owner`      | oui   | oui           | oui              | oui                     |
| `admin`      | oui   | oui           | oui              | oui                     |
| `integrator` | non   | oui           | oui              | oui                     |
| `reader`     | non   | non           | oui              | non                     |

Menu lecteur : Revenue, Reports, Assistant. Menu intégrateur : Revenue, Setup, Build, Activity, Reports, Assistant.

Correspondance plane : owner et admin → `admin`, integrator → `editor`, reader → `reader`.

2FA obligatoire pour signer, inviter, changer un rôle, supprimer l’organisation.
