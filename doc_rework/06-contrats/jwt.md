# Jeton control plane → data plane

Reprend l'ADR 0002 actuel, avec trois changements : `tenant` remplace `org`, les rôles deviennent `admin`, `editor`, `reader`, et `act` porte l'usurpation.

## En-tête

```json
{ "alg": "EdDSA", "typ": "JWT", "kid": "cp-2026-11" }
```

Ed25519 seulement. Le plane refuse tout autre `alg`, `none` compris, et tout `kid` inconnu.

## Revendications

| Claim    | Valeur                                                    | Règle                                                                                           |
| -------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `iss`    | `CONTROL_PLANE_JWT_ISSUER`, ex. `https://app.semforge.eu` | Égalité exacte                                                                                  |
| `aud`    | `data-plane`                                              | Égalité exacte ; une liste est refusée                                                          |
| `sub`    | Identifiant de l'utilisateur (Better Auth)                | Non vide                                                                                        |
| `tenant` | `organization.tenantId`                                   | `^t[a-z0-9]{11}$`                                                                               |
| `role`   | `admin`, `editor` ou `reader`                             | Calculé par `planeRoleFor` : owner et admin → `admin`, integrator → `editor`, reader → `reader` |
| `act`    | Identifiant de l'admin plateforme                         | Seulement en usurpation ou en support                                                           |
| `iat`    | Secondes epoch                                            | Dans le passé, tolérance 30 s                                                                   |
| `exp`    | `iat + 300`                                               | Dans le futur ; `exp − iat` ≤ 300                                                               |
| `jti`    | UUID v4                                                   | Journalisé                                                                                      |

Rien d'autre : ni adresse, ni nom, ni slug, ni liste de permissions. La matrice des droits est dans le plane ([droits](../03-data-plane/socle/authentification-et-droits.md)).

```json
{
	"iss": "https://app.semforge.eu",
	"aud": "data-plane",
	"sub": "usr_8Kq2…",
	"tenant": "t4k9m2x7q1ab",
	"role": "editor",
	"iat": 1795669200,
	"exp": 1795669500,
	"jti": "5b1e0a52-7a0e-4f7e-9f0c-3f4f1c2d9e11"
}
```

## Trois formes

| Forme      | `sub`                | `act`              | `role`              | Le plane accepte                                                     |
| ---------- | -------------------- | ------------------ | ------------------- | -------------------------------------------------------------------- |
| Normale    | L'utilisateur        | absent             | Son rôle            | La matrice des droits                                                |
| Usurpation | L'utilisateur usurpé | L'admin plateforme | Le rôle de l'usurpé | La matrice, sauf `definition.sign`, `tenant.erase`, `bi.credentials` |
| Support    | L'admin plateforme   | Le même admin      | `admin`             | Les seules actions de lecture (`*.read`)                             |

Toute action refusée pour cause d'`act` rend `403 IMPERSONATION_FORBIDDEN`.

## Clés

| Côté          | Variable                                                 | Contenu                                                                              |
| ------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Control plane | `CONTROL_PLANE_JWT_PRIVATE_KEY`, `CONTROL_PLANE_JWT_KID` | Clé privée Ed25519 (PKCS#8 PEM) et son identifiant                                   |
| Plane         | `CONTROL_PLANE_JWT_PUBLIC_KEYS`                          | JWKS : `{"keys": [{"kty": "OKP", "crv": "Ed25519", "kid": "cp-2026-11", "x": "…"}]}` |

Rotation, sans coupure :

1. Ajouter la nouvelle clé publique au JWKS de chaque plane, redémarrer.
2. Basculer la clé privée et le `kid` du control plane.
3. Après 10 minutes (durée d'un jeton plus la tolérance), retirer l'ancienne clé publique.

## Vecteurs (`contracts/vectors/jwt.json`)

Une paire de clés de test, un jeton valide, et un jeton par refus attendu, chacun avec son code :

| Cas                                                                | Attendu                       |
| ------------------------------------------------------------------ | ----------------------------- |
| `alg: none` ; `alg: HS256` signé avec la clé publique comme secret | `401 AUTH_INVALID_TOKEN`      |
| `kid` inconnu ; signature altérée                                  | `401 AUTH_INVALID_TOKEN`      |
| `aud` autre ou en liste ; `iss` autre                              | `401 AUTH_INVALID_TOKEN`      |
| Expiré ; `iat` dans le futur ; durée de 301 s                      | `401 AUTH_INVALID_TOKEN`      |
| `tenant` mal formé ; `role` inconnu ; `sub` vide                   | `401 AUTH_INVALID_TOKEN`      |
| Jeton `reader` sur `POST /v1/runs`                                 | `403 AUTH_FORBIDDEN`          |
| Jeton avec `act` sur la signature                                  | `403 IMPERSONATION_FORBIDDEN` |

Le control plane vérifie qu'il produit le jeton valide à l'octet près (horloge figée) ; le plane rejoue chaque cas dans la suite d'attaque ([suite d'attaque](../07-qualite/suite-d-attaque.md)).
