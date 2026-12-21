import type { ReactNode } from "react";

import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { SectionHead } from "@/components/marketing/primitives/section-head";
import { PlatformPipeline } from "@/components/marketing/visuals/platform-pipeline";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";

const COPY: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
}> = {
	en: {
		kicker: "The platform",
		title: (
			<>
				An end-to-end path, from sources to{" "}
				<span className="marketing-flare-text">signed</span> reads.
			</>
		),
		lead: "Semforge is a data platform. The SaaS revenue pack is the first domain you can activate. Other domains come later.",
	},
	fr: {
		kicker: "La plateforme",
		title: (
			<>
				Un chemin de bout en bout, des sources aux lectures{" "}
				<span className="marketing-flare-text">signées</span>.
			</>
		),
		lead: "Semforge est une plateforme data. Le pack revenus SaaS est le premier domaine activable. Les autres domaines viennent ensuite.",
	},
};

export function PlatformSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];
	return (
		<section id="platform" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<MarketingFrame className="mt-12 px-6 pb-4 lg:px-10">
				<PlatformPipeline locale={locale} />
			</MarketingFrame>
		</section>
	);
}
