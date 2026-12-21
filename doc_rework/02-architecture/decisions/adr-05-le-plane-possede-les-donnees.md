# ADR 05 — Le plane possède tout ce qui est donnée

Statut : proposé.

## Contexte

Aujourd'hui, plusieurs objets de données vivent dans la base du SaaS ou y sont copiés :

- le secret de source, chiffré en AES-GCM (`Source.secretCipher`), renvoyé à chaque soumission puis rescellé en Fernet dans la file du plane ;
- le catalogue de détection, exporté du YAML du plane vers `PlatformSignature` et `PlatformLexicon`, puis renvoyé au plane à chaque détection ;
- les packs d'organisation (`OrganizationPack`), signés Ed25519 pour traverser la frontière ;
- le contrat de rapprochement et les paires validées (`MatchContract`, `MatchPair`), qui contiennent des noms et des e-mails de comptes clients.

Chaque copie demande une synchronisation, un chiffrement de transport ou une signature. Et en site client, ces données sortiraient du réseau du client.

## Décision

Le plane possède et stocke :

| Objet                                     | Table ou lieu                            |
| ----------------------------------------- | ---------------------------------------- |
| Connexions, configuration, secret chiffré | `plane.connections`                      |
| Streams découverts et choisis             | `plane.streams`                          |
| Packs, signatures de détection            | `data-plane/packs/` (dans l'image)       |
| Activations, liaisons, planifications     | `plane.activations`, `plane.schedules`   |
| Définitions, signatures                   | `plane.definitions`                      |
| Rapprochements d'identité (v1.1)          | `plane.match_rules`, `plane.match_pairs` |

Le control plane garde des références (l'organisation, son tenant, son plane) et l'audit de ce que ses utilisateurs ont fait. Il lit le reste par l'API.

## Conséquences

- Un seul chiffrement de secret, au repos dans le plane. Le secret ne passe qu'une fois par le SaaS, à la saisie, sans être écrit.
- La signature Ed25519 des bundles de pack disparaît : rien ne traverse.
- Les écrans Sources et Domains dépendent du plane ; plane injoignable, ils affichent l'état et le dernier contact.
- Les modèles Prisma `Source`, `PlatformSignature`, `PlatformLexicon`, `OrganizationPack`, `MatchContract`, `MatchPair` disparaissent.

## Revoir quand

Un besoin de lister des connexions de plusieurs planes dans un seul écran : ajouter une agrégation côté control plane, sans copier les secrets.
