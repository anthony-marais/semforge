import { Figure } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";
import { cn } from "@/lib/utils";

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
	series: string;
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
		series: "Signed monthly series",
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
		series: "Série mensuelle signée",
	},
};

const MAX_MRR = Math.max(...RECETTE.series);

export function BoardReportVisual({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="bg-marketing-bg-elevated">
				<span className="marketing-flare block h-1 w-full" />
				<div className="p-5 sm:p-8">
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
						<p className="mb-2 font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.series}
						</p>
						<div
							className="flex h-14 items-end gap-px"
							role="img"
							aria-label={copy.series}
						>
							{RECETTE.series.map((value, index) => {
								const height = Math.max(8, (value / MAX_MRR) * 100);
								const isSigned = index === RECETTE.signedIndex;
								return (
									<span
										key={`${value}-${index}`}
										className={cn(
											"min-w-0 flex-1",
											isSigned ? "marketing-flare" : "bg-marketing-fg/20",
										)}
										style={{ height: `${height}%` }}
									/>
								);
							})}
						</div>
					</div>
					<div className="mt-8">
						<p className="font-mono text-xs tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.bridge}
						</p>
						<dl className="mt-3 divide-y divide-marketing-border border-y border-marketing-border">
							<BoardRow label={copy.opening} value={RECETTE.opening} />
							<BoardRow label={copy.added} value={RECETTE.newMrr} />
							<BoardRow
								label={copy.close}
								value={RECETTE.signedMrr}
								emphasize
							/>
						</dl>
					</div>
					<div className="mt-8">
						<p className="font-mono text-xs tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.gapTitle}
						</p>
						<dl className="mt-3 divide-y divide-marketing-border border-y border-marketing-border">
							<BoardRow label={copy.stripe} value={RECETTE.stripeMrr} />
							<BoardRow label={copy.gap} value={RECETTE.gap} />
							<BoardRow
								label={copy.close}
								value={RECETTE.signedMrr}
								emphasize
							/>
						</dl>
					</div>
					<p className="mt-6 text-sm text-marketing-fg-muted">
						{copy.footnote}
					</p>
				</div>
			</div>
		</Figure>
	);
}

function BoardMetric({ label, value }: { label: string; value: string }) {
	return (
		<div className="border border-marketing-border p-3">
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
