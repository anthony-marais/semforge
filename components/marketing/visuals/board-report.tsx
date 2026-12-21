import { Figure } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	company: string;
	period: string;
	signed: string;
	mrr: string;
	arr: string;
	paying: string;
	bridge: string;
	opening: string;
	added: string;
	close: string;
	gapTitle: string;
	stripe: string;
	gap: string;
	footnote: string;
}> = {
	en: {
		company: "Recette SaaS · board report",
		period: "March 2025",
		signed: "mrr@1 · signed definition · synthetic dataset",
		mrr: "Signed MRR",
		arr: "ARR",
		paying: "Paying accounts",
		bridge: "From February to March",
		opening: "Opening MRR",
		added: "New",
		close: "Signed MRR",
		gapTitle: "Why Stripe shows a different number",
		stripe: "Stripe MRR",
		gap: "Gap",
		footnote: "Print this page. Do not rebuild it from exports.",
	},
	fr: {
		company: "Recette SaaS · reporting board",
		period: "Mars 2025",
		signed: "mrr@1 · définition signée · jeu synthétique",
		mrr: "MRR signé",
		arr: "ARR",
		paying: "Comptes payants",
		bridge: "De février à mars",
		opening: "MRR d’ouverture",
		added: "Nouveau",
		close: "MRR signé",
		gapTitle: "Pourquoi Stripe affiche un autre chiffre",
		stripe: "MRR Stripe",
		gap: "Écart",
		footnote:
			"On imprime cette page. On ne la reconstruit pas à partir d’exports.",
	},
};

export function BoardReportVisual({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="bg-marketing-bg-elevated p-5 sm:p-8">
				<div className="flex flex-wrap items-start justify-between gap-3 border-b border-marketing-border pb-4">
					<div>
						<p className="font-display text-xl text-marketing-fg">
							{copy.company}
						</p>
						<p className="mt-1 text-sm text-marketing-fg-muted">
							{copy.period}
						</p>
					</div>
					<p className="font-mono text-[11px] text-marketing-signal">
						{copy.signed}
					</p>
				</div>
				<div className="mt-6 grid gap-4 sm:grid-cols-3">
					<BoardMetric label={copy.mrr} value={RECETTE.signedMrr} />
					<BoardMetric label={copy.arr} value={RECETTE.arr} />
					<BoardMetric label={copy.paying} value={RECETTE.paying} />
				</div>
				<div className="mt-8">
					<p className="font-mono text-xs tracking-[0.12em] text-marketing-fg-subtle uppercase">
						{copy.bridge}
					</p>
					<dl className="mt-3 divide-y divide-marketing-border border-y border-marketing-border">
						<BoardRow label={copy.opening} value={RECETTE.opening} />
						<BoardRow label={copy.added} value={RECETTE.newMrr} />
						<BoardRow label={copy.close} value={RECETTE.signedMrr} emphasize />
					</dl>
				</div>
				<div className="mt-8">
					<p className="font-mono text-xs tracking-[0.12em] text-marketing-fg-subtle uppercase">
						{copy.gapTitle}
					</p>
					<dl className="mt-3 divide-y divide-marketing-border border-y border-marketing-border">
						<BoardRow label={copy.stripe} value={RECETTE.stripeMrr} />
						<BoardRow label={copy.gap} value={RECETTE.gap} />
						<BoardRow label={copy.close} value={RECETTE.signedMrr} emphasize />
					</dl>
				</div>
				<p className="mt-6 text-sm text-marketing-fg-muted">{copy.footnote}</p>
			</div>
		</Figure>
	);
}

function BoardMetric({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
				{label}
			</p>
			<p className="metric-figure mt-2 font-display text-2xl text-marketing-fg sm:text-3xl">
				{value}
			</p>
		</div>
	);
}

function BoardRow({
	label,
	value,
	emphasize = false,
}: {
	label: string;
	value: string;
	emphasize?: boolean;
}) {
	return (
		<div className="flex items-baseline justify-between gap-4 py-3">
			<dt className="text-sm text-marketing-fg-muted">{label}</dt>
			<dd
				className={
					emphasize
						? "metric-figure font-display text-lg text-marketing-fg"
						: "metric-figure text-sm text-marketing-fg"
				}
			>
				{value}
			</dd>
		</div>
	);
}
