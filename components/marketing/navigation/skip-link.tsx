import { useMarketingLocale } from "@/lib/marketing/use-marketing-locale";

const LABEL = {
	en: "Skip to content",
	fr: "Aller au contenu",
} as const;

export function SkipLink() {
	const locale = useMarketingLocale();
	return (
		<a
			href="#main"
			className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:bg-marketing-accent focus:px-3 focus:py-2 focus:text-sm focus:text-marketing-accent-fg"
		>
			{LABEL[locale]}
		</a>
	);
}
