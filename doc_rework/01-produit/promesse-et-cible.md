# Promesse et cible

Sources : `docs/01-produit/vision-et-positionnement.md`, `docs/03-data-products/pack-revenus-saas.md`. Cette page ne change pas la stratégie ; elle la resserre sur ce que la v1 doit prouver.

## Promesse

**Un seul MRR, signé.** Semforge est le notaire privé du MRR d'un éditeur SaaS européen : il calcule le MRR selon des choix écrits, le sponsor les signe, et chaque lecture ensuite cite la version signée.

Le mot qui doit rester : **signé**. Semforge ne se présente pas comme un « ChartMogul européen ».

## Le problème

L'éditeur a au moins trois MRR qui ne tombent pas d'accord : le tableau de bord de Stripe, le tableur du CFO, la base de l'application. Le board, un investisseur ou un auditeur demande un chiffre. Personne ne peut dire lequel est juste ni pourquoi les autres diffèrent.

## Cible (ICP)

Un éditeur SaaS européen qui remplit les trois conditions :

1. **Urgence** : un board, une levée ou un audit dans les trois mois.
2. **Divergence** : au moins deux sources donnent des MRR différents.
3. **Sponsor** : un CFO ou un fondateur prêt à signer une définition.

Sans les trois, la vente ne se fait pas : sans urgence on reporte, sans divergence le tableur suffit, sans sponsor personne ne signe.

## Différence

|                   | Outils de métriques SaaS (ChartMogul, Baremetrics, ProfitWell, Maxio) | Semforge                                               |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------ |
| Règles du MRR     | Celles de l'outil, peu visibles                                       | Écrites, paramétrées, signées, versionnées             |
| Sources           | La facturation                                                        | La facturation **et** la base applicative, puis le CRM |
| Écart avec Stripe | Inexpliqué                                                            | Expliqué choix par choix (v1.1)                        |
| Données           | Chez l'outil, souvent aux États-Unis                                  | Hébergé UE, ou chez le client (plus tard)              |
| Sortie            | Leur tableau de bord                                                  | Rapport signé, PDF, Power BI natif, assistant qui cite |

## Ce qu'on vend

L'unité vendue est **un domaine activé** (un pack). En v1, un seul : Revenus SaaS.

Prix à tester en entretien (hypothèse d'octobre 2026) :

|                   | Prix                      | Contenu                                                   |
| ----------------- | ------------------------- | --------------------------------------------------------- |
| Mise en route     | 1 500 à 3 000 €, une fois | Facturation branchée, six choix signés, premier rapport   |
| Abonnement        | À partir de 490 € / mois  | Une facturation, rafraîchissement quotidien, rapport, PDF |
| Abonnement étendu | À partir de 990 € / mois  | + base applicative, assistant, rafraîchissement horaire   |

La voie tient si la mise en route coûte moins d'une journée de travail humain. La v1 mesure ce temps sur la recette, puis sur les premiers partenaires.

## Ce que la v1 doit prouver

| Preuve                      | Mesure                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Le MRR signé est juste      | Égal à l'oracle chaque mois sur la recette ; égal au chiffre recalculé à la main par le CFO d'un partenaire |
| La mise en route est courte | De la connexion à la signature en moins d'une journée d'intégrateur                                         |
| La signature a un sens      | Chaque choix signé change le chiffre de façon visible et explicable                                         |
| La lecture cite toujours    | Aucun chiffre à l'écran, dans le PDF ou dans l'assistant sans `métrique@version` et fraîcheur               |
