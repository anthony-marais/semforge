import { MarketingFrame } from "@/components/marketing/primitives/frame";
import Link from "@/components/routing/link";
import {
	localizeHref,
	type Localized,
	type MarketingLocale,
} from "@/lib/marketing/i18n";

const COPY: Localized<{
	kicker: string;
	title: string;
	lead: string;
	price: string;
	detail: string;
	items: string[];
	cta: string;
	more: string;
}> = {
	en: {
		kicker: "Offer",
		title: "SaaS pack first.",
		lead: "The sold unit is an activated domain. SaaS pack first. Reference range, excluding tax. No free trial. Design partners get setup on us.",
		price: "From €490 / month",
		detail: "setup €1,500–3,000 · ~2 weeks",
		items: [
			"Postgres, Stripe, HubSpot, or CSV",
			"Six definition choices signed by the CFO",
			"Board report: dashboard, PDF, Power BI",
			"Assistant with a proof folder",
		],
		cta: "Talk about your MRR",
		more: "See the offer",
	},
	fr: {
		kicker: "Offre",
		title: "Le pack SaaS d’abord.",
		lead: "L’unité vendue est un domaine activé. Le pack SaaS d’abord. Fourchette de référence, hors taxes. Pas d’essai gratuit. Mise en route offerte aux partenaires de conception.",
		price: "Dès 490 € / mois",
		detail: "mise en route 1 500–3 000 € · ~2 semaines",
		items: [
			"Postgres, Stripe, HubSpot ou CSV",
			"Six choix de définition signés par le DAF",
			"Reporting board : tableau de bord, PDF, Power BI",
			"Assistant avec dossier de preuve",
		],
		cta: "Parler de votre MRR",
		more: "Voir l’offre",
	},
};

export function OfferTeaser({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];
	return (
		<section id="offer" className="scroll-mt-14 py-16 lg:py-24">
			<MarketingFrame className="grid gap-10 px-6 lg:grid-cols-12 lg:px-10">
				<div className="lg:col-span-5">
					<p className="marketing-kicker marketing-index">{copy.kicker}</p>
					<h2 className="tracking-display-tight mt-4 font-display text-4xl text-marketing-fg sm:text-5xl">
						{copy.title}
					</h2>
					<p className="mt-4 text-base leading-7 text-marketing-fg-muted">
						{copy.lead}
					</p>
				</div>
				<div className="marketing-surface p-6 lg:col-span-7 lg:p-8">
					<p className="font-display text-3xl text-marketing-fg">
						{copy.price}
					</p>
					<p className="mt-2 font-mono text-xs text-marketing-fg-subtle">
						{copy.detail}
					</p>
					<ul className="mt-6 space-y-3 text-sm leading-6 text-marketing-fg">
						{copy.items.map((item) => (
							<li key={item}>{item}</li>
						))}
					</ul>
					<div className="mt-8 flex flex-wrap gap-3">
						<Link
							href={localizeHref("/contact?intent=saas", locale)}
							className="marketing-btn marketing-btn-primary"
						>
							{copy.cta}
						</Link>
						<Link
							href={localizeHref("/pricing", locale)}
							className="marketing-btn marketing-btn-ghost"
						>
							{copy.more}
						</Link>
					</div>
				</div>
			</MarketingFrame>
		</section>
	);
}
