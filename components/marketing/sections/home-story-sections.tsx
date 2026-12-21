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
				Three MRRs before the board. Due diligence finds a{" "}
				<span className="marketing-flare-text">fourth</span>.
			</>
		),
		before: "Today",
		after: "With Semforge",
		rows: [
			[
				"Stripe says one MRR, the product database another, the CFO spreadsheet a third.",
				"One MRR definition, signed by the founder or CFO — versioned.",
			],
			[
				"Someone rebuilds the board pack from exports every month.",
				"Board report, dashboard, PDF, and Power BI all read the signed figure.",
			],
			[
				"Annual plans, trials, and discounts are reinvented in each tool.",
				"Six choices are written once. Changing them needs a new signature.",
			],
			[
				"An AI assistant on raw exports invents a fourth MRR.",
				"The assistant cites the signed metric — or stays quiet.",
			],
		],
	},
	fr: {
		kicker: "Le problème",
		title: (
			<>
				Trois MRR avant le board. La due diligence en trouve un{" "}
				<span className="marketing-flare-text">quatrième</span>.
			</>
		),
		before: "Aujourd’hui",
		after: "Avec Semforge",
		rows: [
			[
				"Stripe dit un MRR, la base produit un autre, le tableur du DAF un troisième.",
				"Une seule définition de MRR, signée par le fondateur ou le DAF — versionnée.",
			],
			[
				"Quelqu’un reconstruit le pack board à partir d’exports chaque mois.",
				"Reporting board, tableau de bord, PDF et Power BI lisent le chiffre signé.",
			],
			[
				"Plans annuels, essais et remises sont réinventés dans chaque outil.",
				"Six choix sont écrits une fois. Les changer demande une nouvelle signature.",
			],
			[
				"Un assistant IA sur des exports invente un quatrième MRR.",
				"L’assistant cite la métrique signée — ou se tait.",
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
		kicker: "Who it is for — now",
		title: (
			<>
				SaaS teams who need one MRR before the next{" "}
				<span className="marketing-flare-text">board</span>.
			</>
		),
		items: [
			{
				who: "SaaS founders & CFOs",
				pain: "MRR in Stripe, MRR in the product database, MRR in the spreadsheet — and a board or fundraise in the next weeks.",
				promise:
					"One signed MRR, ARR, and paying accounts — from €490 / month.",
				cta: "For SaaS teams",
				href: "/saas",
			},
			{
				who: "Design partners",
				pain: "The pack is being built. Your billing source and disputed choices shape the defaults.",
				promise:
					"Setup on us, price locked twelve months, monthly feedback call.",
				cta: "Become a design partner",
				href: "/design-partners",
			},
			{
				who: "Already on a MRR dashboard?",
				pain: "It computes Stripe's MRR well. It does not say which number the board can sign when the sources disagree.",
				promise:
					"Keep it. Semforge notarises the figure across sources — signed, not just charted.",
				cta: "How a number is signed",
				href: "/#path",
			},
			{
				who: "Hosting & compliance",
				pain: "Most MRR tools run in someone else’s cloud. You need your files in the EU, or on your own network.",
				promise: "Two planes, one door. The SaaS never stores a customer row.",
				cta: "Security & placement",
				href: "/security",
			},
		],
	},
	fr: {
		kicker: "Pour qui — maintenant",
		title: (
			<>
				Les éditeurs SaaS qui ont besoin d’un seul MRR avant le prochain{" "}
				<span className="marketing-flare-text">board</span>.
			</>
		),
		items: [
			{
				who: "Fondateurs & DAF SaaS",
				pain: "Un MRR dans Stripe, un autre dans la base produit, un troisième dans le tableur — et un board ou une levée dans les semaines qui viennent.",
				promise:
					"Un seul MRR, ARR et comptes payants signés — dès 490 € / mois.",
				cta: "Pour les éditeurs SaaS",
				href: "/saas",
			},
			{
				who: "Partenaires de conception",
				pain: "Le pack est en construction. Votre source de facturation et vos choix contestés fixent les défauts.",
				promise:
					"Mise en route offerte, prix bloqué douze mois, point de retour mensuel.",
				cta: "Devenir partenaire de conception",
				href: "/design-partners",
			},
			{
				who: "Déjà un dashboard MRR ?",
				pain: "Il calcule bien le MRR de Stripe. Il ne dit pas quel chiffre le board peut signer quand les sources divergent.",
				promise:
					"Gardez-le. Semforge notarie le chiffre entre les sources — signé, pas seulement affiché.",
				cta: "Comment un chiffre est signé",
				href: "/#path",
			},
			{
				who: "Hébergement et conformité",
				pain: "La plupart des outils MRR tournent dans le cloud de quelqu’un d’autre. Il vous faut vos fichiers dans l’UE, ou sur votre propre réseau.",
				promise:
					"Deux plans, une porte. Le SaaS ne stocke jamais une ligne client.",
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
		lead: "No MRR is signed in a customer's production yet. We would rather show the state of the build than invent proof.",
		columns: [
			{
				label: "Runs today",
				items: [
					"Connecting Postgres, Stripe, HubSpot, or CSV, and proposing the saas_revenue pack from the streams",
					"Bronze Parquet, dbt build, signed Gold 1.0.0 on the recette, and cited reads",
					"The recette oracle and the signed read return 16 536,41 € for March 2025",
				],
			},
			{
				label: "Being built",
				items: [
					"Design-partner setups on live billing",
					"Hosted placement named in the contract",
					"The SaaS revenue pack with sponsors who sign",
				],
			},
			{
				label: "Not yet",
				items: [
					"Other published packs",
					"A MRR signed on a live customer's Stripe",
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
		lead: "Aucun MRR n’est encore signé en production chez un client. Nous préférons montrer l’état de la construction plutôt qu’inventer une preuve.",
		columns: [
			{
				label: "Tourne aujourd’hui",
				items: [
					"Brancher Postgres, Stripe, HubSpot ou un CSV, et proposer le pack saas_revenue depuis les streams",
					"Bronze Parquet, construction dbt, Gold 1.0.0 signé sur la recette, et lectures citées",
					"L’oracle de recette et la lecture signée rendent 16 536,41 € pour mars 2025",
				],
			},
			{
				label: "En construction",
				items: [
					"Mises en route partenaires sur une facturation réelle",
					"Placement hébergé nommé dans le contrat",
					"Le pack revenus SaaS avec des sponsors qui signent",
				],
			},
			{
				label: "Pas encore",
				items: [
					"D’autres packs publiés",
					"Un MRR signé sur le Stripe d’un vrai client",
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
