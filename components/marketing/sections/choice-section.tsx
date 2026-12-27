import type { ReactNode } from "react";

import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { SectionHead } from "@/components/marketing/primitives/section-head";
import { ChoiceExplorer } from "@/components/marketing/visuals/choice-explorer";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";

const COPY: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
}> = {
	en: {
		kicker: "Six signed choices",
		title: (
			<>
				The same rows, two named definitions, two{" "}
				<span className="marketing-flare-text">totals</span>.
			</>
		),
		lead: "On the saas_revenue recette, signed defaults give 16 536,41 €. The CFO sheet choices give 18 261,91 €. Each switch below is a recette recomputation, not a guessed gap.",
	},
	fr: {
		kicker: "Six choix signés",
		title: (
			<>
				Les mêmes lignes, deux définitions nommées, deux{" "}
				<span className="marketing-flare-text">totaux</span>.
			</>
		),
		lead: "Sur la recette saas_revenue, les défauts signés donnent 16 536,41 €. Les choix du tableur DAF donnent 18 261,91 €. Chaque bascule ci-dessous est un recalcul de recette, pas un écart inventé.",
	},
};

export function ChoiceSection({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];
	return (
		<section id="choices" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<MarketingFrame className="mt-12 px-6 lg:px-10">
				<ChoiceExplorer locale={locale} />
			</MarketingFrame>
		</section>
	);
}
