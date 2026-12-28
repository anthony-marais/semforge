# ADR V2-12 — Versioning Git des définitions

**Accepté pour construction ultérieure.** Une organisation peut relier un provider Git. Git mémorise les définitions. Semforge publie. Un merge, un push ou une revue Git n’écrit jamais le Gold live. Seule la signature publie.

Décisions figées :

- Un dépôt par organisation, un dossier par domaine. Le glossaire et les correspondances restent à la racine. Un mapping domaine → dépôt pourra venir plus tard, sans être exigé.
- Contrat Git unique : `test`, `discover`, `pull`, `push`. Premier lot : GitHub App comme preuve SaaS, Git HTTPS générique comme filet GitLab / self-hosted. Les OAuth nommés GitLab, Azure DevOps et Bitbucket viennent ensuite.
- Aucun push à chaque enregistrement d’atelier. Commit de brouillon à la demande sur `draft/{domain}`. Push automatique du snapshot signé, avec tag `{domain}/v{n}`, à la signature.
- Revue Git informative sur Check. La signature Semforge reste la seule publication. Une option d’organisation « exiger une PR mergée » pourra venir ensuite, éteinte par défaut.

Le terminal, le client Git et `profiles.yml` libre restent hors atelier. Les secrets Git restent dans le plane, chiffrés, jamais renvoyés. Un échec de push après signature ne rollback pas le Gold.
