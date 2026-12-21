# Comptes et organisations

Routeurs `account`, `organization`, `members`. Écrans `(auth)`, onboarding, [réglages](../../01-produit/ecrans/reglages.md).

## Authentification (Better Auth)

| Fonction               | Réglage                                                                                                                                                                                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E-mail et mot de passe | Vérification de l'e-mail obligatoire avant d'entrer dans une organisation ; mot de passe de 12 caractères au moins                                                                                                                                                                                                                 |
| Passkey                | Proposée après la première connexion                                                                                                                                                                                                                                                                                               |
| 2FA (TOTP)             | Obligatoire pour `owner` et `admin` (ils signent) et pour l'admin plateforme ; facultative pour `integrator` et `reader`. Sans elle, un owner ou un admin garde la lecture ; signer, inviter, changer un rôle et supprimer l'organisation sont refusés (`FORBIDDEN`, raison `two_factor_required`) et l'écran propose de l'activer |
| Sessions               | 7 jours glissants, cookie `Secure`, `HttpOnly`, `SameSite=Lax`                                                                                                                                                                                                                                                                     |
| Limites                | Limites de débit intégrées sur connexion, inscription, réinitialisation                                                                                                                                                                                                                                                            |
| Organisations          | Greffon organisation avec les champs `tenantId`, `status`, `dataPlaneId`, `timezone`, `locale` ; rôles `owner`, `admin`, `integrator`, `reader`                                                                                                                                                                                    |
| Admin                  | Greffon admin : rôle plateforme, bannissement, usurpation                                                                                                                                                                                                                                                                          |

## Créer une organisation (onboarding)

1. Nom et slug ; le fuseau est proposé depuis le navigateur.
2. Le control plane crée l'organisation en `provisioning`, génère `tenantId`, la rattache au plane par défaut (`DEFAULT_DATA_PLANE_SLUG`), fait du créateur l'`owner`.
3. Il appelle `tenant.open` (idempotent). Succès : `active`, redirection vers Sources. Échec : l'écran propose de réessayer ; l'admin plateforme le voit aussi.

## Membres

| Action                  | Qui          | Règle                                                                   |
| ----------------------- | ------------ | ----------------------------------------------------------------------- |
| Inviter                 | owner, admin | Courriel avec lien valable 7 jours ; rôle choisi à l'invitation         |
| Accepter                | l'invité     | Connexion ou inscription avec le même e-mail                            |
| Changer un rôle         | owner, admin | Un admin ne touche pas un owner ; il reste toujours un owner            |
| Retirer                 | owner, admin | Mêmes règles ; un membre peut se retirer lui-même sauf le dernier owner |
| Transférer la propriété | owner        | Le destinataire est déjà membre ; l'ancien owner devient admin          |

## Supprimer une organisation

1. L'owner tape le slug ; l'organisation passe en `deleting`.
2. `tenant.erase` (le plane répond `202`).
3. Suppression de l'organisation, des membres, invitations et notifications ; une ligne d'audit garde le tenant, l'auteur et l'heure.
4. Courriel à l'owner. À la réception de `tenant.erased`, une seconde ligne d'audit note la fin de l'effacement.

Refusée pendant une usurpation.

## Procédures

| Routeur        | Procédures                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `account`      | `get`, `update` (nom, langue), `sessions`, `revokeSession` ; mot de passe, passkey et 2FA passent par les routes Better Auth |
| `organization` | `create`, `get`, `update` (nom, slug, fuseau, langue), `retryProvisioning`, `transferOwnership`, `delete`                    |
| `members`      | `list`, `invite`, `revokeInvitation`, `acceptInvitation`, `changeRole`, `remove`                                             |

## Tests

- Un `integrator` qui appelle `members.changeRole` reçoit `FORBIDDEN`.
- Le dernier owner ne peut ni partir ni être rétrogradé.
- `tenantId` ne change pas quand le slug change ; la mise à jour du slug ne touche pas le plane.
- Suppression : le faux plane reçoit `tenant.erase` avec la confirmation, l'organisation disparaît, l'audit reste.
