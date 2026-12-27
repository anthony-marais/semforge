import { Figure, WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	window: string;
	stripe: string;
	product: string;
	cfo: string;
	note: string;
}> = {
	en: {
		window: "March 2025 · three reads",
		stripe: "Stripe dashboard",
		product: "Signed product read",
		cfo: "CFO spreadsheet",
		note: "Same month on the recette. Three figures, already in disagreement.",
	},
	fr: {
		window: "Mars 2025 · trois lectures",
		stripe: "Tableau Stripe",
		product: "Lecture produit signée",
		cfo: "Tableur du DAF",
		note: "Même mois sur la recette. Trois chiffres, déjà en désaccord.",
	},
};

const MAX_MRR = RECETTE.cfoSheetValue;

export function ThreeMrrs({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];
	const rows: Array<{
		label: string;
		value: string;
		amount: number;
		signed?: boolean;
	}> = [
		{
			label: copy.stripe,
			value: RECETTE.stripeMrr,
			amount: RECETTE.stripeMrrValue,
		},
		{
			label: copy.product,
			value: RECETTE.signedMrr,
			amount: RECETTE.signedMrrValue,
			signed: true,
		},
		{
			label: copy.cfo,
			value: RECETTE.cfoSheet,
			amount: RECETTE.cfoSheetValue,
		},
	];

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.window} />
				<div className="p-5 sm:p-6">
					<p className="text-sm text-marketing-fg-muted">{copy.note}</p>
					<ul className="mt-5 space-y-4">
						{rows.map((row) => (
							<li key={row.label}>
								<div className="flex items-baseline justify-between gap-4">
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
								</div>
								<div className="mt-2 h-1.5 bg-marketing-border">
									<span
										className={
											row.signed
												? "marketing-flare block h-full"
												: "block h-full bg-marketing-fg/25"
										}
										style={{ width: `${(row.amount / MAX_MRR) * 100}%` }}
									/>
								</div>
							</li>
						))}
					</ul>
				</div>
			</div>
		</Figure>
	);
}
