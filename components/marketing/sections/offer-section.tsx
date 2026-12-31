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
	ctaTitle: string;
	ctaLead: string;
	items: string[];
	cta: string;
	more: string;
}> = {
	en: {
		kicker: "Offer",
		title: "One activated domain.",
		lead: "The sold unit is an activated domain. Ontology is proposed from the sources. A person retains, then signs. No free trial. Design partners get setup on us.",
		ctaTitle: "Talk about your first domain.",
		ctaLead:
			"A 30-minute call is enough to see if the platform and a first signed model fit.",
		items: [
			"Postgres, MySQL, Stripe, HubSpot, CSV, or documents",
			"Ontology proposed from the sources, then retained",
			"Board report: dashboard, PDF, Power BI",
			"Assistant and explorer on the signed model",
		],
		cta: "Talk about your project",
		more: "How it works",
	},
	fr: {
		kicker: "Offre",
		title: "Un domaine activé.",
		lead: "L’unité vendue est un domaine activé. L’ontologie est proposée depuis les sources. Une personne retient, puis signe. Pas d’essai gratuit. Mise en route offerte aux partenaires de conception.",
		ctaTitle: "Parler de votre premier domaine.",
		ctaLead:
			"Un appel de 30 minutes suffit pour voir si la plateforme et un premier modèle signé conviennent.",
		items: [
			"Postgres, MySQL, Stripe, HubSpot, CSV ou documents",
			"Ontologie proposée depuis les sources, puis retenue",
			"Reporting board : tableau de bord, PDF, Power BI",
			"Assistant et explorateur sur le modèle signé",
		],
		cta: "Parler de votre projet",
		more: "Comment ça marche",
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
						{copy.ctaTitle}
					</p>
					<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
						{copy.ctaLead}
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
							href={localizeHref("/#path", locale)}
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
