import type { CSSProperties } from "react";

import { Figure } from "@/components/marketing/primitives/figure";
import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { HeroCycle } from "@/components/marketing/visuals/hero-cycle";
import Link from "@/components/routing/link";
import {
	localizeHref,
	type Localized,
	type MarketingLocale,
} from "@/lib/marketing/i18n";
import { recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	badge: string;
	first: string;
	flare: string;
	last: string;
	lead: string;
	pilot: string;
	how: string;
	channels: string;
}> = {
	en: {
		badge: "Horizontal data platform · design partners open",
		first: "From your sources to a figure",
		flare: "signed",
		last: "read the same everywhere.",
		lead: "Semforge welcomes an organization, connects its sources, proposes the business domains those sources allow, builds a medallion, and publishes signed Apache Ossie models. Reporting tools and LLMs read those models. saas_revenue remains the proof pack.",
		pilot: "Talk about your project",
		how: "How it works",
		channels:
			"Sources · ontology · mapping · medallion · signed Ossie · dashboard, PDF, Power BI, assistant",
	},
	fr: {
		badge: "Plateforme data horizontale · partenaires de conception ouverts",
		first: "De vos sources à un chiffre",
		flare: "signé",
		last: "lu partout pareil.",
		lead: "Semforge accueille une organisation, connecte ses sources, propose les domaines métier que ces sources permettent, construit un médaillon, et publie des modèles sémantiques Ossie signés. Les outils de reporting et les LLM lisent ces modèles. saas_revenue reste le pack de preuve.",
		pilot: "Parler de votre projet",
		how: "Comment ça marche",
		channels:
			"Sources · ontologie · mapping · médaillon · Ossie signé · tableau de bord, PDF, Power BI, assistant",
	},
};

export function HeroSection({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];
	const href = (path: string) => localizeHref(path, locale);

	return (
		<section
			id="hero"
			className="relative scroll-mt-14 overflow-hidden border-b border-marketing-border"
		>
			<MarketingFrame bordered className="relative">
				<div className="relative z-10 grid items-center gap-12 px-6 pt-24 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,34rem)] lg:gap-12 lg:px-10 lg:pb-20">
					<div className="flex max-w-3xl flex-col items-start text-left">
						<Link
							href={href("/design-partners")}
							className="mb-6 inline-flex min-h-9 items-center gap-2 border border-marketing-border px-3 py-1.5 text-xs text-marketing-fg-muted hover:border-marketing-fg hover:text-marketing-fg"
						>
							<span className="marketing-flare size-1.5 rounded-full" />
							<span className="text-marketing-fg">{copy.badge}</span>
							<span aria-hidden>→</span>
						</Link>

						<h1 className="tracking-display-tight font-display text-[2.25rem] leading-[0.98] text-balance text-marketing-fg sm:text-5xl lg:text-6xl">
							<span
								className="hero-rise block"
								style={{ "--rise-delay": "0s" } as CSSProperties}
							>
								{copy.first}{" "}
								<span className="hero-flare-live marketing-flare-text">
									{copy.flare}
								</span>
							</span>
							<span
								className="hero-rise mt-1 block"
								style={{ "--rise-delay": "0.08s" } as CSSProperties}
							>
								{copy.last}
							</span>
						</h1>

						<p className="mt-6 max-w-xl text-base leading-7 text-pretty text-marketing-fg-muted">
							{copy.lead}
						</p>

						<div className="mt-8 flex flex-wrap items-center gap-3">
							<Link
								href={href("/contact?intent=saas")}
								className="marketing-btn marketing-btn-primary"
							>
								{copy.pilot}
							</Link>
							<Link
								href={href("/#path")}
								className="marketing-btn marketing-btn-ghost"
							>
								{copy.how}
							</Link>
						</div>
						<p className="mt-6 font-mono text-xs tracking-[0.08em] text-marketing-fg-subtle uppercase">
							{copy.channels}
						</p>
					</div>

					<Figure caption={recetteCaption(locale)} className="w-full">
						<HeroCycle locale={locale} />
					</Figure>
				</div>
			</MarketingFrame>
		</section>
	);
}
