import { PlatformPipeline } from "@/components/marketing/visuals/platform-pipeline";
import type { MarketingLocale } from "@/lib/marketing/i18n";

export function SignedFlow({ locale = "en" }: { locale?: MarketingLocale }) {
	return <PlatformPipeline locale={locale} />;
}
