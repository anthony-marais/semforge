import { LegalContent } from "@/components/marketing/content/legal-content";
import type { MarketingLocale } from "@/lib/marketing/i18n";
import { cn } from "@/lib/utils";

export function MarketingLegalPage({
	page,
	locale = "en",
}: {
	page: { title: string; body: string };
	locale?: MarketingLocale;
}) {
	return (
		<main className="isolate overflow-clip">
			<section className="py-16 pt-32 lg:pt-40">
				<div className="mx-auto flex max-w-2xl flex-col gap-6 px-6 md:max-w-3xl lg:px-10">
					<div className="text-sm font-semibold text-marketing-fg-subtle">
						{locale === "fr" ? "Mentions" : "Legal"}
					</div>
					<h1
						className={cn(
							"font-display text-[2rem] leading-10 tracking-tight text-pretty",
							"text-marketing-fg sm:text-5xl sm:leading-14",
						)}
					>
						{page.title}
					</h1>
				</div>
			</section>
			<div className="mx-auto max-w-2xl px-6 md:max-w-3xl lg:px-10">
				<div className="border-t border-marketing-border" />
			</div>
			<section className="py-16">
				<LegalContent content={page.body} />
			</section>
		</main>
	);
}
