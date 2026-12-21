import { Figure } from "@/components/marketing/primitives/figure";
import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { PageHero } from "@/components/marketing/primitives/section-head";
import {
	CtaSection,
	type CtaContent,
} from "@/components/marketing/sections/cta-section";
import { FaqSection } from "@/components/marketing/sections/faq-section";
import { OfferTeaser } from "@/components/marketing/sections/offer-section";
import { BoardReportVisual } from "@/components/marketing/visuals/board-report";
import { SignedConsole } from "@/components/marketing/visuals/signed-console";
import { SignedFlow } from "@/components/marketing/visuals/signed-flow";
import { TwoPlanes } from "@/components/marketing/visuals/two-planes";
import { type Localized, type MarketingLocale } from "@/lib/marketing/i18n";
import { recetteCaption } from "@/lib/marketing/recette-figures";

const PAGE_CTA: Localized<CtaContent> = {
	en: {
		headline: (
			<>
				Talk about <span className="marketing-flare-text">your</span> MRR.
			</>
		),
		description: "A 30-minute call. Four questions. No free trial.",
		primaryCta: { text: "Talk about your MRR", href: "/contact?intent=saas" },
		secondaryCta: { text: "See the offer", href: "/pricing" },
	},
	fr: {
		kicker: "Avant de signer",
		headline: (
			<>
				Parler de <span className="marketing-flare-text">votre</span> MRR.
			</>
		),
		description:
			"Un appel de 30 minutes. Quatre questions. Pas d’essai gratuit.",
		primaryCta: { text: "Parler de votre MRR", href: "/contact?intent=saas" },
		secondaryCta: { text: "Voir l’offre", href: "/pricing" },
	},
};

const PROJECT_CTA: Localized<CtaContent> = {
	en: {
		headline: (
			<>
				Talk about <span className="marketing-flare-text">your</span> project.
			</>
		),
		description: "A 30-minute call. Four questions. No free trial.",
		primaryCta: {
			text: "Talk about your project",
			href: "/contact?intent=saas",
		},
		secondaryCta: { text: "See the offer", href: "/pricing" },
	},
	fr: {
		kicker: "Avant de signer",
		headline: (
			<>
				Parler de <span className="marketing-flare-text">votre</span> projet.
			</>
		),
		description:
			"Un appel de 30 minutes. Quatre questions. Pas d’essai gratuit.",
		primaryCta: {
			text: "Parler de votre projet",
			href: "/contact?intent=saas",
		},
		secondaryCta: { text: "Voir l’offre", href: "/pricing" },
	},
};

export const PRICING_META: Localized<{ title: string; description: string }> = {
	en: {
		title: "Offer",
		description:
			"SaaS revenue pack from €490 / month after a two-week setup. No free trial.",
	},
	fr: {
		title: "Offre",
		description:
			"Pack revenus SaaS dès 490 € / mois après deux semaines de mise en route. Pas d’essai gratuit.",
	},
};

export function PricingPage({ locale }: { locale: MarketingLocale }) {
	const hero =
		locale === "fr"
			? {
					kicker: "Offre",
					title: (
						<>
							Un seul MRR <span className="marketing-flare-text">signé</span>,
							au prix d’un outil SaaS.
						</>
					),
					lead: "Un MRR que signe votre fondateur ou votre DAF, servi au board, au tableau de bord et à l’assistant. L’unité vendue est un domaine activé : aujourd’hui le pack revenus SaaS.",
				}
			: {
					kicker: "Offer",
					title: (
						<>
							One <span className="marketing-flare-text">signed</span> MRR,
							priced like a SaaS tool.
						</>
					),
					lead: "One MRR your founder or CFO signs, served to the board, the dashboard, and the assistant. The sold unit is an activated domain: today the SaaS revenue pack.",
				};

	return (
		<>
			<PageHero id="pricing" {...hero} />
			<MarketingFrame className="px-6 pb-16 lg:px-10">
				<BoardReportVisual locale={locale} />
			</MarketingFrame>
			<div className="marketing-light">
				<OfferTeaser locale={locale} />
			</div>
			<FaqSection
				content={{
					headline:
						locale === "fr"
							? "Questions sur l’offre"
							: "Questions on the offer",
					items:
						locale === "fr"
							? [
									{
										question: "Par où commencer ?",
										answer:
											"Le pack revenus SaaS : environ deux semaines de mise en route, puis dès 490 € / mois. Si le sponsor ne signe pas, on s’arrête.",
									},
									{
										question: "Pourquoi pas d’essai gratuit ?",
										answer:
											"Un démarrage gratuit brouille le signal : aligner un chiffre, ou essayer un outil ?",
									},
									{
										question: "Les lecteurs sont-ils facturés ?",
										answer: "Pas un par un. La facture suit le pack.",
									},
								]
							: [
									{
										question: "Where should a SaaS team start?",
										answer:
											"The SaaS revenue pack: about two weeks of setup, then from €490 / month. If the sponsor does not sign, we stop.",
									},
									{
										question: "Why is there no free trial?",
										answer:
											"A free start blurs the signal: aligning a number versus browsing a tool.",
									},
									{
										question: "Are readers billed?",
										answer: "Not one by one. The invoice follows the pack.",
									},
								],
				}}
			/>
			<CtaSection content={PAGE_CTA[locale]} />
		</>
	);
}

export const SAAS_META: Localized<{ title: string; description: string }> = {
	en: {
		title: "For SaaS teams",
		description:
			"One MRR, signed by your CFO. Postgres, Stripe, HubSpot, or CSV feed one definition of MRR, ARR, and paying accounts.",
	},
	fr: {
		title: "Pour les éditeurs SaaS",
		description:
			"Un seul MRR, signé par votre DAF. Postgres, Stripe, HubSpot ou CSV alimentent une seule définition du MRR, de l’ARR et des comptes payants.",
	},
};

export function SaasPage({ locale }: { locale: MarketingLocale }) {
	const isFr = locale === "fr";
	return (
		<>
			<PageHero
				id="saas"
				kicker={isFr ? "Pour les éditeurs SaaS" : "For SaaS teams"}
				title={
					isFr ? (
						<>
							Un seul MRR, <span className="marketing-flare-text">signé</span>.
						</>
					) : (
						<>
							One MRR, <span className="marketing-flare-text">signed</span>.
						</>
					)
				}
				lead={
					isFr
						? "Le pack revenus SaaS est la première activation de la plateforme Semforge. Facturation, base produit, HubSpot et CSV alimentent une définition. Le board, le tableau de bord et l’assistant lisent le même chiffre signé."
						: "The SaaS revenue pack is the first activation of the Semforge platform. Billing, the product database, HubSpot, and CSV feed one definition. The board, the dashboard, and the assistant read the same signed figure."
				}
			/>
			<MarketingFrame className="px-6 pb-12 lg:px-10">
				<Figure caption={recetteCaption(locale)}>
					<SignedConsole locale={locale} />
				</Figure>
			</MarketingFrame>
			<MarketingFrame className="grid gap-px border-y border-marketing-border sm:grid-cols-3 lg:border-x">
				{(isFr
					? [
							["mrr", "Somme signée des abonnements actifs, selon six choix."],
							[
								"arr",
								"Métrique calculée : 12 × mrr, dans la définition signée.",
							],
							[
								"paying_accounts",
								"Comptes qui portent un MRR signé ce mois-là.",
							],
						]
					: [
							["mrr", "Signed sum of active subscriptions, under six choices."],
							[
								"arr",
								"Calculated metric: 12 × mrr, inside the signed definition.",
							],
							[
								"paying_accounts",
								"Accounts that carry a signed MRR that month.",
							],
						]
				).map(([name, body]) => (
					<article
						key={name}
						className="border-b border-marketing-border p-6 sm:border-r sm:border-b-0 sm:last:border-r-0 lg:p-8"
					>
						<p className="font-mono text-xs text-marketing-signal">{name}</p>
						<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
							{body}
						</p>
					</article>
				))}
			</MarketingFrame>
			<CtaSection content={PAGE_CTA[locale]} />
		</>
	);
}

export const SECURITY_META: Localized<{ title: string; description: string }> =
	{
		en: {
			title: "Security & placement",
			description:
				"Two planes, one door. The SaaS never stores a customer row or a source secret.",
		},
		fr: {
			title: "Sécurité et placement",
			description:
				"Deux plans, une porte. Le SaaS ne stocke jamais une ligne client ni un secret de source.",
		},
	};

export function SecurityPage({ locale }: { locale: MarketingLocale }) {
	const isFr = locale === "fr";
	const items = isFr
		? [
				[
					"Deux plans",
					"Control plane TanStack et data plane FastAPI. Une seule passerelle JWT.",
				],
				[
					"Secrets",
					"Les secrets de source restent dans le plane. Le SaaS ne les voit pas.",
				],
				[
					"Tenant",
					"Un identifiant de tenant immuable. Le plane filtre par le jeton.",
				],
				[
					"Signature",
					"Rien n’est publié sans signature. Un contrôle en échec bloque.",
				],
			]
		: [
				[
					"Two planes",
					"TanStack control plane and FastAPI data plane. One JWT gateway.",
				],
				[
					"Secrets",
					"Source secrets stay in the plane. The SaaS never sees them.",
				],
				["Tenant", "An immutable tenant id. The plane filters by the token."],
				[
					"Signature",
					"Nothing is published without a signature. A failed check blocks.",
				],
			];

	return (
		<>
			<PageHero
				id="security"
				kicker={isFr ? "Sécurité et placement" : "Security & placement"}
				title={
					isFr ? (
						<>
							Vos fichiers restent là où le{" "}
							<span className="marketing-flare-text">contrat</span> le prévoit.
						</>
					) : (
						<>
							Your files stay where the{" "}
							<span className="marketing-flare-text">contract</span> says.
						</>
					)
				}
				lead={
					isFr
						? "L’hébergement, les contrôles et qui décide — écrits pour la DSI."
						: "Placement, controls, and who decides — written for the CIO."
				}
			/>
			<MarketingFrame className="px-6 pb-12 lg:px-10">
				<TwoPlanes locale={locale} />
			</MarketingFrame>
			<MarketingFrame className="grid border-y border-marketing-border sm:grid-cols-2 lg:border-x">
				{items.map(([title, body]) => (
					<article
						key={title}
						className="border-b border-marketing-border p-6 sm:odd:border-r lg:p-8"
					>
						<h2 className="font-display text-xl text-marketing-fg">{title}</h2>
						<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
							{body}
						</p>
					</article>
				))}
			</MarketingFrame>
			<CtaSection content={PROJECT_CTA[locale]} />
		</>
	);
}

export const CONCEPTS_META: Localized<{ title: string; description: string }> =
	{
		en: {
			title: "Concepts",
			description:
				"The words Semforge puts in your hands: source, pack, Bronze, build, Gold, Ossie, signature, citation.",
		},
		fr: {
			title: "Concepts",
			description:
				"Les mots que Semforge met entre vos mains : source, pack, Bronze, build, Gold, Ossie, signature, citation.",
		},
	};

export function ConceptsPage({ locale }: { locale: MarketingLocale }) {
	const isFr = locale === "fr";
	const items = isFr
		? [
				[
					"Source",
					"Postgres, Stripe, HubSpot ou CSV. HubSpot apporte les sociétés CRM pour l’identité. Les secrets restent dans le data plane.",
				],
				[
					"Pack",
					"saas_revenue 1.0.0 / 1.1.0 : SQL dbt écrit à la main, six paramètres. Semforge le propose depuis les streams. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon ; mouvements et NRR après signature.",
				],
				[
					"Bronze",
					"Copie brute Parquet. Le SaaS ne stocke jamais une ligne client.",
				],
				[
					"Build",
					"dbt unifie les sources : staging, intermediate, puis Gold. Un test en échec bloque.",
				],
				["Gold", "Schéma étoile Postgres. Un chiffre sort de query_metric."],
				[
					"Ossie",
					"Format YAML des métriques. Le contrat que lisent le tableau de bord, le PDF, Power BI et l’assistant.",
				],
				[
					"Signature",
					"Le sponsor signe. Signer publie le brouillon. Un diff sémantique précède.",
				],
				[
					"Citation",
					"Chaque lecture cite mrr@version, la fraîcheur et la qualité.",
				],
				[
					"Identité",
					"Paires same / narrower / unresolved entre compte app, Stripe et HubSpot.",
				],
				[
					"Power BI",
					"Un PBIP généré depuis la définition signée. Le rapport lit le Gold. Il ne recalcule pas.",
				],
			]
		: [
				[
					"Source",
					"Postgres, Stripe, HubSpot, or CSV. HubSpot brings CRM companies for identity. Secrets stay in the data plane.",
				],
				[
					"Pack",
					"saas_revenue 1.0.0 / 1.1.0: handwritten dbt SQL, six parameters. Semforge proposes it from the streams. Recette live stays 1.0.0. 1.1.0 opens as a draft; movements and NRR appear after signature.",
				],
				["Bronze", "Raw Parquet copy. The SaaS never stores a customer row."],
				[
					"Build",
					"dbt unifies the sources: staging, intermediate, then Gold. A failed test blocks.",
				],
				["Gold", "Postgres star schema. A figure comes from query_metric."],
				[
					"Ossie",
					"YAML format for metrics. The contract the dashboard, PDF, Power BI, and assistant read.",
				],
				[
					"Signature",
					"The sponsor signs. Signing publishes the draft. A semantic diff comes first.",
				],
				["Citation", "Every read cites mrr@version, freshness, and quality."],
				[
					"Identity",
					"same / narrower / unresolved pairs between app account, Stripe, and HubSpot.",
				],
				[
					"Power BI",
					"A PBIP generated from the signed definition. The report reads Gold. It does not recalculate.",
				],
			];

	return (
		<>
			<PageHero
				id="concepts"
				kicker="Concepts"
				title={
					isFr ? (
						<>
							Le vocabulaire de la{" "}
							<span className="marketing-flare-text">plateforme</span>.
						</>
					) : (
						<>
							The vocabulary of the{" "}
							<span className="marketing-flare-text">platform</span>.
						</>
					)
				}
				lead={
					isFr
						? "De la source jusqu’à une citation. Assez pour lire un rapport et un dossier de preuve."
						: "From a source to a citation. Enough to read a report and a proof folder."
				}
			/>
			<MarketingFrame className="px-6 pb-16 lg:px-10">
				<SignedFlow locale={locale} />
			</MarketingFrame>
			<MarketingFrame className="grid border-y border-marketing-border sm:grid-cols-2 lg:border-x">
				{items.map(([title, body]) => (
					<article
						key={title}
						id={title === "Power BI" ? "power-bi" : undefined}
						className="border-b border-marketing-border p-6 sm:odd:border-r lg:p-8"
					>
						<h2 className="font-display text-xl text-marketing-fg">{title}</h2>
						<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
							{body}
						</p>
					</article>
				))}
			</MarketingFrame>
			<section id="power-bi" className="border-b border-marketing-border py-16">
				<MarketingFrame className="px-6 lg:px-10">
					<p className="marketing-kicker">Power BI</p>
					<h2 className="mt-4 font-display text-3xl text-marketing-fg">
						{isFr ? "Prêt pour Power BI" : "Power BI ready"}
					</h2>
					<p className="mt-4 max-w-2xl text-sm leading-6 text-marketing-fg-muted">
						{isFr
							? "Un PBIP est généré depuis la définition signée. Le rapport lit le Gold. Il ne recalcule pas le MRR."
							: "A PBIP is generated from the signed definition. The report reads Gold. It does not recompute MRR."}
					</p>
				</MarketingFrame>
			</section>
			<CtaSection content={PROJECT_CTA[locale]} />
		</>
	);
}

export const DESIGN_META: Localized<{ title: string; description: string }> = {
	en: {
		title: "Design partners",
		description:
			"Shape the SaaS revenue pack with us. Setup on us, price locked twelve months.",
	},
	fr: {
		title: "Partenaires de conception",
		description:
			"Construisez le pack revenus SaaS avec nous. Mise en route offerte, prix bloqué douze mois.",
	},
};

export function DesignPartnersPage({ locale }: { locale: MarketingLocale }) {
	const isFr = locale === "fr";
	return (
		<>
			<PageHero
				id="design-partners"
				kicker={isFr ? "Partenaires de conception" : "Design partners"}
				title={
					isFr ? (
						<>
							Construisez le pack avec{" "}
							<span className="marketing-flare-text">nous</span>.
						</>
					) : (
						<>
							Shape the pack with{" "}
							<span className="marketing-flare-text">us</span>.
						</>
					)
				}
				lead={
					isFr
						? "Mise en route offerte, prix bloqué douze mois, point de retour mensuel. En échange : vos choix contestés, et un sponsor qui signe."
						: "Setup on us, price locked twelve months, monthly feedback call. In return: your disputed choices, and a sponsor who signs."
				}
			/>
			<CtaSection content={PROJECT_CTA[locale]} />
		</>
	);
}

export const ABOUT_META: Localized<{ title: string; description: string }> = {
	en: {
		title: "The project",
		description:
			"An end-to-end data platform. Today: the SaaS revenue pack, with signed reads.",
	},
	fr: {
		title: "Le projet",
		description:
			"Une plateforme data de bout en bout. Aujourd’hui : le pack revenus SaaS, avec des lectures signées.",
	},
};

export function AboutPage({ locale = "en" }: { locale?: MarketingLocale }) {
	const isFr = locale === "fr";
	return (
		<>
			<PageHero
				id="about"
				kicker={isFr ? "Le projet" : "The project"}
				title={
					isFr ? (
						<>
							La plateforme de la donnée{" "}
							<span className="marketing-flare-text">métier</span>.
						</>
					) : (
						<>
							A data platform for{" "}
							<span className="marketing-flare-text">business</span> reads.
						</>
					)
				}
				lead={
					isFr
						? "Semforge est une plateforme data de bout en bout. Les sources disparates deviennent des lectures signées. Aujourd’hui, le pack revenus SaaS est la première activation. La promesse, les limites, et ce qui n’est pas encore vrai."
						: "Semforge is an end-to-end data platform. Disparate sources become signed reads. Today the SaaS revenue pack is the first activation. The promise, the limits, and what is not true yet."
				}
			/>
			<MarketingFrame className="grid gap-8 px-6 pb-16 lg:grid-cols-3 lg:px-10">
				<article>
					<h2 className="font-display text-xl text-marketing-fg">
						{isFr ? "La promesse" : "The promise"}
					</h2>
					<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
						{isFr
							? "Brancher Postgres, Stripe, HubSpot ou un CSV. Semforge propose le pack et les liaisons. Le Gold est construit. Une signature publie. Chaque lecture cite mrr@version."
							: "Connect Postgres, Stripe, HubSpot, or a CSV. Semforge proposes the pack and the bindings. Gold is built. A signature publishes. Every read cites mrr@version."}
					</p>
				</article>
				<article>
					<h2 className="font-display text-xl text-marketing-fg">
						{isFr ? "Les limites" : "The limits"}
					</h2>
					<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
						{isFr
							? "Pas de LTV, pas de CAC, pas de SQL libre pour les lecteurs, pas de facturation Semforge dans l’app. Un seul pack publié : saas_revenue. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon."
							: "No LTV, no CAC, no free SQL for readers, no Semforge billing in the app. One published pack: saas_revenue. Recette live stays 1.0.0. 1.1.0 opens as a draft."}
					</p>
				</article>
				<article>
					<h2 className="font-display text-xl text-marketing-fg">
						{isFr ? "Pas encore" : "Not yet"}
					</h2>
					<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
						{isFr
							? "Pas d’autres packs. Pas de MRR signé sur le Stripe d’un vrai client. Pas d’ISO 27001 ni de SOC 2."
							: "No other packs. No MRR signed on a live customer's Stripe. No ISO 27001 or SOC 2."}
					</p>
				</article>
			</MarketingFrame>
			<CtaSection content={PROJECT_CTA[locale]} />
		</>
	);
}
