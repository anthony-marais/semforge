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
		secondaryCta: { text: "How it works", href: "/#path" },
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
		secondaryCta: { text: "Comment ça marche", href: "/#path" },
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
		secondaryCta: { text: "How it works", href: "/#path" },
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
		secondaryCta: { text: "Comment ça marche", href: "/#path" },
	},
};

export const PRICING_META: Localized<{ title: string; description: string }> = {
	en: {
		title: "Offer",
		description:
			"An activated domain. SaaS revenue pack first. Talk about your project.",
	},
	fr: {
		title: "Offre",
		description:
			"Un domaine activé. Pack revenus SaaS d’abord. Parler de votre projet.",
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
							lu partout pareil.
						</>
					),
					lead: "Un MRR que signe votre fondateur ou votre DAF, servi au board, au tableau de bord et à l’assistant. L’unité vendue est un domaine activé. Le pack revenus SaaS est le premier domaine commercial. saas_revenue reste le pack de preuve.",
				}
			: {
					kicker: "Offer",
					title: (
						<>
							One <span className="marketing-flare-text">signed</span> MRR, read
							the same everywhere.
						</>
					),
					lead: "One MRR your founder or CFO signs, served to the board, the dashboard, and the assistant. The sold unit is an activated domain. The SaaS revenue pack is the first commercial domain. saas_revenue remains the proof pack.",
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
											"Le pack revenus SaaS : environ deux semaines de mise en route, ontologie proposée, six choix signés. Si le sponsor ne signe pas, on s’arrête. Un appel de 30 minutes suffit pour commencer.",
									},
									{
										question: "Pourquoi pas d’essai gratuit ?",
										answer:
											"Un démarrage gratuit brouille le signal : aligner un chiffre, ou essayer un outil ?",
									},
									{
										question: "Les lecteurs sont-ils facturés ?",
										answer:
											"Pas un par un. L’accès lecteur suit le domaine activé.",
									},
								]
							: [
									{
										question: "Where should a SaaS team start?",
										answer:
											"The SaaS revenue pack: about two weeks of setup, ontology proposed, six choices signed. If the sponsor does not sign, we stop. A 30-minute call is enough to start.",
									},
									{
										question: "Why is there no free trial?",
										answer:
											"A free start blurs the signal: aligning a number versus browsing a tool.",
									},
									{
										question: "Are readers billed?",
										answer:
											"Not one by one. Reader access follows the activated domain.",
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
			"One MRR, signed by your CFO. Postgres, MySQL, Stripe, HubSpot, CSV, or documents feed one definition of MRR, ARR, and paying accounts.",
	},
	fr: {
		title: "Pour les éditeurs SaaS",
		description:
			"Un seul MRR, signé par votre DAF. Postgres, MySQL, Stripe, HubSpot, CSV ou documents alimentent une seule définition du MRR, de l’ARR et des comptes payants.",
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
						? "Le pack revenus SaaS est le premier domaine commercial de la plateforme Semforge, et le pack de preuve. Postgres, MySQL, Stripe, HubSpot, CSV et documents alimentent une définition. Le board, le tableau de bord et l’assistant lisent le même chiffre signé."
						: "The SaaS revenue pack is the first commercial domain of the Semforge platform, and the proof pack. Postgres, MySQL, Stripe, HubSpot, CSV, and documents feed one definition. The board, the dashboard, and the assistant read the same signed figure."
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
				"The words Semforge puts in your hands: source, ontology, pack, medallion, Ossie, signature, citation, RAG.",
		},
		fr: {
			title: "Concepts",
			description:
				"Les mots que Semforge met entre vos mains : source, ontologie, pack, médaillon, Ossie, signature, citation, RAG.",
		},
	};

export function ConceptsPage({ locale }: { locale: MarketingLocale }) {
	const isFr = locale === "fr";
	const items = isFr
		? [
				[
					"Source",
					"Postgres, MySQL, Stripe, HubSpot, CSV ou documents. Un connecteur entre s’il tient test, discover, extract et preview. Les secrets restent dans le data plane.",
				],
				[
					"Ontologie",
					"Modèle de connaissance d’un domaine : concepts, relations, règles, glossaire. Indépendant des tables. Le mapping vient ensuite. L’humain active. Rien n’est publié ici.",
				],
				[
					"Pack",
					"Domaine métier activable. saas_revenue 1.0.0 / 1.1.0 reste le pack de preuve. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon. ops_health 1.0.0 est un second pack publié.",
				],
				[
					"Médaillon",
					"Bronze copie brute Parquet. Silver tables métier. Gold schéma étoile. dbt est le seul calculateur. Un test en échec bloque.",
				],
				[
					"Atelier",
					"Poste de l’intégrateur : DAG, run de brouillon, impact, dérive, preview. L’atelier ne publie pas.",
				],
				["Gold", "Schéma étoile Postgres. Un chiffre sort de query_metric."],
				[
					"Ossie",
					"Modèle sémantique Apache signé : datasets, métriques, dimensions, ai_context. Le contrat que lisent le tableau de bord, le PDF, Power BI et l’assistant.",
				],
				[
					"Signature",
					"Le sponsor signe. Signer publie le brouillon. Un diff sémantique et le blast radius précèdent. Un refresh reconstruit. Il ne publie pas.",
				],
				[
					"Citation",
					"Chaque lecture cite version, lot, fraîcheur et qualité. Sur saas_revenue : mrr@version.",
				],
				[
					"RAG",
					"Index des documents acceptés du tenant. Extraits cités. Aucun montant ne sort de cette voie.",
				],
				[
					"Identité",
					"Paires same / narrower / unresolved entre compte app, Stripe et HubSpot.",
				],
				[
					"Power BI",
					"Un PBIP compilé depuis le modèle Ossie signé. Le rôle BI lit le Gold live. Le rapport ne recalcule pas.",
				],
			]
		: [
				[
					"Source",
					"Postgres, MySQL, Stripe, HubSpot, CSV, or documents. A connector enters if it holds test, discover, extract, and preview. Secrets stay in the data plane.",
				],
				[
					"Ontology",
					"Domain knowledge model: concepts, relations, rules, glossary. Independent of tables. Mapping comes next. A person activates. Nothing is published here.",
				],
				[
					"Pack",
					"An activatable business domain. saas_revenue 1.0.0 / 1.1.0 remains the proof pack. Recette live stays 1.0.0. 1.1.0 opens as a draft. ops_health 1.0.0 is a second published pack.",
				],
				[
					"Medallion",
					"Bronze is the raw Parquet copy. Silver holds cleaned business tables. Gold is the star schema. dbt is the only calculator. A failed test blocks.",
				],
				[
					"Workshop",
					"The integrator’s bench: DAG, draft run, impact, drift, preview. The workshop does not publish.",
				],
				["Gold", "Postgres star schema. A figure comes from query_metric."],
				[
					"Ossie",
					"Signed Apache semantic model: datasets, metrics, dimensions, ai_context. The contract the dashboard, PDF, Power BI, and assistant read.",
				],
				[
					"Signature",
					"The sponsor signs. Signing publishes the draft. A semantic diff and blast radius come first. Refresh rebuilds. It does not publish.",
				],
				[
					"Citation",
					"Every read cites version, batch, freshness, and quality. On saas_revenue: mrr@version.",
				],
				[
					"RAG",
					"Index of the tenant’s accepted documents. Cited excerpts. No amount leaves this path.",
				],
				[
					"Identity",
					"same / narrower / unresolved pairs between app account, Stripe, and HubSpot.",
				],
				[
					"Power BI",
					"A PBIP compiled from the signed Ossie model. The BI role reads live Gold. The report does not recalculate.",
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
						? "De la source jusqu’à une citation. Ontologie, médaillon, Ossie signé, lectures et RAG."
						: "From a source to a citation. Ontology, medallion, signed Ossie, reads, and RAG."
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
							? "Un PBIP est compilé depuis le modèle Ossie signé. Le rapport lit le Gold live. Il ne recalcule pas le chiffre."
							: "A PBIP is compiled from the signed Ossie model. The report reads live Gold. It does not recompute the figure."}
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
			"Shape the first live setups with us. Setup on us, monthly feedback call.",
	},
	fr: {
		title: "Partenaires de conception",
		description:
			"Construisez les premières mises en route avec nous. Mise en route offerte, point de retour mensuel.",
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
							Construisez la plateforme avec{" "}
							<span className="marketing-flare-text">nous</span>.
						</>
					) : (
						<>
							Shape the platform with{" "}
							<span className="marketing-flare-text">us</span>.
						</>
					)
				}
				lead={
					isFr
						? "Mise en route offerte, point de retour mensuel. En échange : vos sources, vos choix contestés, et un sponsor qui signe."
						: "Setup on us, monthly feedback call. In return: your sources, your disputed choices, and a sponsor who signs."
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
			"A horizontal data platform. Signed Ossie models. saas_revenue remains the proof pack.",
	},
	fr: {
		title: "Le projet",
		description:
			"Une plateforme data horizontale. Des modèles Ossie signés. saas_revenue reste le pack de preuve.",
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
						? "Semforge accueille une organisation, connecte ses sources, propose les domaines métier, construit un médaillon, et publie des modèles Ossie signés. saas_revenue reste le pack de preuve. La promesse, les limites, et ce qui n’est pas encore vrai."
						: "Semforge welcomes an organization, connects its sources, proposes business domains, builds a medallion, and publishes signed Ossie models. saas_revenue remains the proof pack. The promise, the limits, and what is not true yet."
				}
			/>
			<MarketingFrame className="grid gap-8 px-6 pb-16 lg:grid-cols-3 lg:px-10">
				<article>
					<h2 className="font-display text-xl text-marketing-fg">
						{isFr ? "La promesse" : "The promise"}
					</h2>
					<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
						{isFr
							? "Brancher Postgres, MySQL, Stripe, HubSpot, un CSV ou des documents. L’ontologie propose. Une personne active. dbt construit le médaillon. Une signature publie l’Ossie. Un chiffre cité reste un chiffre signé."
							: "Connect Postgres, MySQL, Stripe, HubSpot, a CSV, or documents. The ontology proposes. A person activates. dbt builds the medallion. A signature publishes Ossie. A cited figure remains a signed figure."}
					</p>
				</article>
				<article>
					<h2 className="font-display text-xl text-marketing-fg">
						{isFr ? "Les limites" : "The limits"}
					</h2>
					<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
						{isFr
							? "Pas de LTV, pas de CAC, pas de SQL libre pour les lecteurs, pas de facturation Semforge dans l’app, pas de text-to-SQL. Le RAG ne produit aucun montant. saas_revenue reste le pack de preuve. La recette live reste 1.0.0. ops_health est un second pack publié."
							: "No LTV, no CAC, no free SQL for readers, no Semforge billing in the app, no text-to-SQL. RAG produces no amount. saas_revenue remains the proof pack. Recette live stays 1.0.0. ops_health is a second published pack."}
					</p>
				</article>
				<article>
					<h2 className="font-display text-xl text-marketing-fg">
						{isFr ? "Pas encore" : "Not yet"}
					</h2>
					<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
						{isFr
							? "Pas de second pack métier en production client. Pas de MRR signé sur le Stripe d’un vrai client. Pas de BigQuery, SQL Server ou Snowflake. Pas d’ISO 27001 ni de SOC 2."
							: "No second business pack in client production. No MRR signed on a live customer's Stripe. No BigQuery, SQL Server, or Snowflake yet. No ISO 27001 or SOC 2."}
					</p>
				</article>
			</MarketingFrame>
			<CtaSection content={PROJECT_CTA[locale]} />
		</>
	);
}
