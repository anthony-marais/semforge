import type { ReactNode } from "react";

import { MarketingFrame } from "@/components/marketing/primitives/frame";
import Link from "@/components/routing/link";
import { localizeHref } from "@/lib/marketing/i18n";
import { useMarketingLocale } from "@/lib/marketing/use-marketing-locale";
import { cn } from "@/lib/utils";

export type CtaContent = {
	kicker?: string;
	headline: ReactNode;
	description: string;
	questions?: string[];
	primaryCta: { text: string; href: string };
	secondaryCta: { text: string; href: string };
};

export function CtaSection({
	centered = false,
	content,
}: {
	centered?: boolean;
	content: CtaContent;
}) {
	const {
		kicker = "Before you sign",
		headline,
		description,
		questions,
		primaryCta,
		secondaryCta,
	} = content;
	const locale = useMarketingLocale();
	const hasQuestions = Boolean(questions && questions.length > 0);

	return (
		<section id="cta" className="scroll-mt-14 bg-marketing-bg-elevated">
			<div aria-hidden className="marketing-flare h-px w-full" />
			<MarketingFrame
				className={cn(
					"px-6 pt-16 lg:px-10 lg:pt-24",
					centered && "text-center",
				)}
			>
				<p className={cn("marketing-kicker", centered && "mx-auto")}>
					{kicker}
				</p>
				<h2
					className={cn(
						"tracking-display-tight mt-4 max-w-3xl font-display text-4xl text-balance text-marketing-fg sm:text-5xl sm:leading-[1.05] lg:text-6xl lg:leading-[1.02]",
						centered && "mx-auto",
					)}
				>
					{headline}
				</h2>
				<p
					className={cn(
						"mt-5 max-w-2xl text-base leading-7 text-pretty text-marketing-fg-muted",
						centered && "mx-auto",
					)}
				>
					{description}
				</p>
			</MarketingFrame>

			{hasQuestions ? (
				<div className="mt-12 border-y border-marketing-border">
					<MarketingFrame className="grid sm:grid-cols-2 lg:border-x lg:border-marketing-border">
						{questions?.map((question, index) => (
							<article
								key={question}
								className="border-b border-marketing-border p-6 sm:odd:border-r lg:p-8"
							>
								<p className="font-mono text-xs text-marketing-signal">
									{String(index + 1).padStart(2, "0")}
								</p>
								<p className="mt-3 text-sm leading-6 text-marketing-fg">
									{question}
								</p>
							</article>
						))}
					</MarketingFrame>
				</div>
			) : null}

			<MarketingFrame className="flex flex-wrap gap-3 px-6 py-10 lg:px-10">
				<Link
					href={localizeHref(primaryCta.href, locale)}
					className="marketing-btn marketing-btn-primary"
				>
					{primaryCta.text}
				</Link>
				<Link
					href={localizeHref(secondaryCta.href, locale)}
					className="marketing-btn marketing-btn-ghost"
				>
					{secondaryCta.text}
				</Link>
			</MarketingFrame>
		</section>
	);
}
