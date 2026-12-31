import type { ReactNode } from "react";

import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { SectionHead } from "@/components/marketing/primitives/section-head";
import { ThreeMrrs } from "@/components/marketing/visuals/three-mrrs";
import Link from "@/components/routing/link";
import {
	localizeHref,
	type Localized,
	type MarketingLocale,
} from "@/lib/marketing/i18n";

const PROBLEM: Localized<{
	kicker: string;
	title: ReactNode;
	before: string;
	after: string;
	rows: ReadonlyArray<readonly [string, string]>;
}> = {
	en: {
		kicker: "The problem",
		title: (
			<>
				Sources disagree. Due diligence finds another{" "}
				<span className="marketing-flare-text">figure</span>.
			</>
		),
		before: "Today",
		after: "With Semforge",
		rows: [
			[
				"Stripe says one figure, the product database another, the spreadsheet a third.",
				"One definition, signed by a named owner — versioned.",
			],
			[
				"Someone rebuilds the board pack from exports every month.",
				"Board report, dashboard, PDF, and Power BI all read the signed figure.",
			],
			[
				"Each tool reinvents the calculation choices.",
				"Choices are written once. Changing them needs a new signature.",
			],
			[
				"An AI assistant on raw exports invents another figure.",
				"The assistant cites the signed Ossie metric. RAG stays on documents.",
			],
		],
	},
	fr: {
		kicker: "Le problème",
		title: (
			<>
				Les sources divergent. La due diligence trouve un autre{" "}
				<span className="marketing-flare-text">chiffre</span>.
			</>
		),
		before: "Aujourd’hui",
		after: "Avec Semforge",
		rows: [
			[
				"Stripe dit un chiffre, la base produit un autre, le tableur un troisième.",
				"Une seule définition, signée par un responsable nommé — versionnée.",
			],
			[
				"Quelqu’un reconstruit le pack board à partir d’exports chaque mois.",
				"Reporting board, tableau de bord, PDF et Power BI lisent le chiffre signé.",
			],
			[
				"Chaque outil réinvente les choix de calcul.",
				"Les choix sont écrits une fois. Les changer demande une nouvelle signature.",
			],
			[
				"Un assistant IA sur des exports invente un autre chiffre.",
				"L’assistant cite la métrique Ossie signée. Le RAG reste sur les documents.",
			],
		],
	},
};

export function ProblemSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = PROBLEM[locale];
	return (
		<section id="problem" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} />
			<MarketingFrame className="mt-12 px-6 lg:px-10">
				<ThreeMrrs locale={locale} />
			</MarketingFrame>
			<div className="mt-12 border-y border-marketing-border">
				<MarketingFrame className="lg:border-x lg:border-marketing-border">
					<div className="hidden grid-cols-2 border-b border-marketing-border sm:grid">
						<p className="border-r border-marketing-border px-6 py-3 font-mono text-xs text-marketing-fg-subtle lg:px-10">
							{copy.before}
						</p>
						<p className="px-6 py-3 font-mono text-xs text-marketing-signal lg:px-10">
							{copy.after}
						</p>
					</div>
					<ul className="divide-y divide-marketing-border">
						{copy.rows.map(([before, after]) => (
							<li key={before} className="grid sm:grid-cols-2">
								<p className="flex gap-3 px-6 pt-5 pb-2 text-sm leading-6 text-marketing-fg-muted sm:border-r sm:border-marketing-border sm:py-6 lg:px-10">
									<span aria-hidden className="text-marketing-fg-subtle">
										✕
									</span>
									<span>
										<span className="sr-only">{copy.before}: </span>
										{before}
									</span>
								</p>
								<p className="flex gap-3 px-6 pt-2 pb-5 text-sm leading-6 text-marketing-fg sm:py-6 lg:px-10">
									<span aria-hidden className="text-marketing-signal">
										✓
									</span>
									<span>
										<span className="sr-only">{copy.after}: </span>
										{after}
									</span>
								</p>
							</li>
						))}
					</ul>
				</MarketingFrame>
			</div>
		</section>
	);
}

type Segment = {
	who: string;
	pain: string;
	promise: string;
	cta: string;
	href: string;
};

const SEGMENTS: Localized<{
	kicker: string;
	title: ReactNode;
	items: readonly Segment[];
}> = {
	en: {
		kicker: "Who it is for",
		title: (
			<>
				Any organization that must{" "}
				<span className="marketing-flare-text">sign</span> a figure.
			</>
		),
		items: [
			{
				who: "Operations, finance, and product teams",
				pain: "The billing system says one thing, the product database another, the CRM a third — and someone has to answer anyway.",
				promise:
					"Connect the sources, retain a discovered ontology, then read cited entities and figures.",
				cta: "See the platform",
				href: "/#platform",
			},
			{
				who: "SaaS example",
				pain: "A SaaS publisher can use Semforge on subscriptions and accounts. That case is an example, not the product definition.",
				promise:
					"The same path applies: ontology from sources, signed model, cited reads.",
				cta: "See the SaaS example",
				href: "/saas",
			},
			{
				who: "Design partners",
				pain: "The first live setups shape the defaults. Your sources and disputed choices matter.",
				promise: "Setup on us, monthly feedback call.",
				cta: "Become a design partner",
				href: "/design-partners",
			},
			{
				who: "Hosting & compliance",
				pain: "You need your files in the EU, or on your own network. The SaaS must never store a customer row.",
				promise: "Two planes, one door. Secrets stay in the data plane.",
				cta: "Security & placement",
				href: "/security",
			},
		],
	},
	fr: {
		kicker: "Pour qui",
		title: (
			<>
				Toute organisation qui doit{" "}
				<span className="marketing-flare-text">signer</span> un chiffre.
			</>
		),
		items: [
			{
				who: "Équipes ops, finance et produit",
				pain: "La facturation dit une chose, la base produit une autre, le CRM une troisième — et quelqu’un doit quand même répondre.",
				promise:
					"Connecter les sources, retenir une ontologie découverte, puis lire des fiches et des chiffres cités.",
				cta: "Voir la plateforme",
				href: "/#platform",
			},
			{
				who: "Exemple SaaS",
				pain: "Un éditeur SaaS peut utiliser Semforge sur les abonnements et les comptes. Ce cas est un exemple, pas la définition du produit.",
				promise:
					"Le même parcours s’applique : ontologie depuis les sources, modèle signé, lectures citées.",
				cta: "Voir l’exemple SaaS",
				href: "/saas",
			},
			{
				who: "Partenaires de conception",
				pain: "Les premières mises en route réelles fixent les défauts. Vos sources et vos choix contestés comptent.",
				promise: "Mise en route offerte, point de retour mensuel.",
				cta: "Devenir partenaire de conception",
				href: "/design-partners",
			},
			{
				who: "Hébergement et conformité",
				pain: "Il vous faut vos fichiers dans l’UE, ou sur votre propre réseau. Le SaaS ne doit jamais stocker une ligne client.",
				promise:
					"Deux plans, une porte. Les secrets restent dans le data plane.",
				cta: "Sécurité et placement",
				href: "/security",
			},
		],
	},
};

export function SegmentsSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = SEGMENTS[locale];
	return (
		<section id="segments" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} />
			<div className="mt-12 border-y border-marketing-border">
				<MarketingFrame className="grid sm:grid-cols-2 lg:grid-cols-4 lg:border-x lg:border-marketing-border">
					{copy.items.map((item) => (
						<Link
							key={item.who}
							href={localizeHref(item.href, locale)}
							className="group flex flex-col border-b border-marketing-border p-6 transition-colors hover:bg-marketing-bg-elevated sm:odd:border-r lg:border-r lg:border-b-0 lg:p-8 lg:last:border-r-0"
						>
							<p className="font-display text-xl text-marketing-fg">
								{item.who}
							</p>
							<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
								{item.pain}
							</p>
							<p className="mt-4 text-sm leading-6 text-marketing-fg">
								{item.promise}
							</p>
							<span className="mt-auto pt-6 text-sm text-marketing-signal">
								{item.cta}{" "}
								<span
									aria-hidden
									className="inline-block transition-transform group-hover:translate-x-0.5"
								>
									→
								</span>
							</span>
						</Link>
					))}
				</MarketingFrame>
			</div>
		</section>
	);
}

const STATUS: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
	columns: ReadonlyArray<{ label: string; items: readonly string[] }>;
	cta: string;
}> = {
	en: {
		kicker: "Where we are",
		title: (
			<>
				No borrowed logos. What{" "}
				<span className="marketing-flare-text">runs</span>, and what does not
				yet.
			</>
		),
		lead: "No published model is signed in a customer's production yet. We would rather show the state of the build than invent proof.",
		columns: [
			{
				label: "Runs today",
				items: [
					"Connecting Postgres, MySQL, Stripe, HubSpot, CSV, or documents, then proposing an ontology from those sources",
					"dbt medallion, signed Ossie on Gold, cited reads, documentary RAG, and PBIP compiled from Ossie",
					"The recette discovers a domain, signs it, and reads a cited answer",
				],
			},
			{
				label: "Being built",
				items: [
					"Design-partner setups on live sources",
					"Hosted placement named in the contract",
					"A first live sponsor who signs a published model",
				],
			},
			{
				label: "Not yet",
				items: [
					"A second live client signature",
					"A published model signed on a live customer's sources",
					"ISO 27001 or SOC 2 certificates",
				],
			},
		],
		cta: "Become a design partner",
	},
	fr: {
		kicker: "Où on en est",
		title: (
			<>
				Pas de logos empruntés. Ce qui{" "}
				<span className="marketing-flare-text">tourne</span>, et ce qui ne
				tourne pas encore.
			</>
		),
		lead: "Aucun modèle publié n’est encore signé en production chez un client. Nous préférons montrer l’état de la construction plutôt qu’inventer une preuve.",
		columns: [
			{
				label: "Tourne aujourd’hui",
				items: [
					"Brancher Postgres, MySQL, Stripe, HubSpot, un CSV ou des documents, puis proposer une ontologie depuis ces sources",
					"Médaillon dbt, Ossie signé sur le Gold, lectures citées, RAG documentaire, et PBIP compilé depuis Ossie",
					"La recette découvre un domaine, le signe, puis lit une réponse citée",
				],
			},
			{
				label: "En construction",
				items: [
					"Mises en route partenaires sur des sources réelles",
					"Placement hébergé nommé dans le contrat",
					"Un premier sponsor live qui signe un modèle publié",
				],
			},
			{
				label: "Pas encore",
				items: [
					"Une seconde signature chez un client réel",
					"Un modèle publié signé sur les sources d’un vrai client",
					"Les certificats ISO 27001 ou SOC 2",
				],
			},
		],
		cta: "Devenir partenaire de conception",
	},
};

export function StatusSection({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = STATUS[locale];
	return (
		<section id="status" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<div className="mt-12 border-y border-marketing-border">
				<MarketingFrame className="grid sm:grid-cols-3 lg:border-x lg:border-marketing-border">
					{copy.columns.map((column, index) => (
						<div
							key={column.label}
							className="border-b border-marketing-border p-6 last:border-b-0 sm:border-r sm:border-b-0 sm:last:border-r-0 lg:p-8"
						>
							<p
								className={
									index === 0
										? "font-mono text-xs text-marketing-signal"
										: "font-mono text-xs text-marketing-fg-subtle"
								}
							>
								{column.label}
							</p>
							<ul className="mt-4 space-y-3 text-sm leading-6 text-marketing-fg-muted">
								{column.items.map((item) => (
									<li key={item}>{item}</li>
								))}
							</ul>
						</div>
					))}
				</MarketingFrame>
			</div>
			<MarketingFrame className="flex justify-end px-6 py-6 lg:px-10">
				<Link
					href={localizeHref("/design-partners", locale)}
					className="marketing-btn marketing-btn-ghost"
				>
					{copy.cta} <span aria-hidden>→</span>
				</Link>
			</MarketingFrame>
		</section>
	);
}
