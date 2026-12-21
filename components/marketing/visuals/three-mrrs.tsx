import { Figure } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	stripe: string;
	product: string;
	cfo: string;
	note: string;
}> = {
	en: {
		stripe: "Stripe dashboard",
		product: "Signed product read",
		cfo: "CFO spreadsheet",
		note: "Same month on the recette. Three figures, already in disagreement.",
	},
	fr: {
		stripe: "Tableau Stripe",
		product: "Lecture produit signée",
		cfo: "Tableur du DAF",
		note: "Même mois sur la recette. Trois chiffres, déjà en désaccord.",
	},
};

export function ThreeMrrs({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];
	const rows: Array<{ label: string; value: string; signed?: boolean }> = [
		{ label: copy.stripe, value: RECETTE.stripeMrr },
		{ label: copy.product, value: RECETTE.signedMrr, signed: true },
		{ label: copy.cfo, value: RECETTE.cfoSheet },
	];

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="p-5 sm:p-6">
				<p className="text-sm text-marketing-fg-muted">{copy.note}</p>
				<ul className="mt-5 divide-y divide-marketing-border border-y border-marketing-border">
					{rows.map((row) => (
						<li
							key={row.label}
							className="flex items-baseline justify-between gap-4 py-4"
						>
							<span className="text-sm text-marketing-fg-muted">
								{row.label}
							</span>
							<span
								className={
									row.signed
										? "metric-figure font-display text-2xl text-marketing-fg"
										: "metric-figure font-display text-2xl text-marketing-fg-muted"
								}
							>
								{row.value}
							</span>
						</li>
					))}
				</ul>
			</div>
		</Figure>
	);
}
