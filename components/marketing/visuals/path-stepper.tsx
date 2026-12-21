"use client";

import { useState } from "react";

import { Figure } from "@/components/marketing/primitives/figure";
import { PathScene } from "@/components/marketing/visuals/path-scenes";
import type { MarketingLocale } from "@/lib/marketing/i18n";
import { recetteCaption } from "@/lib/marketing/recette-figures";
import { cn } from "@/lib/utils";

export function PathStepper({
	locale = "en",
	steps,
}: {
	locale?: MarketingLocale;
	steps: Array<{ title: string; body: string }>;
}) {
	const [active, setActive] = useState(0);
	const current = steps[active] ?? steps[0];

	return (
		<div className="mt-12 border-y border-marketing-border">
			<div className="mx-auto grid w-full max-w-7xl lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:border-x lg:border-marketing-border">
				<ol className="border-b border-marketing-border lg:border-r lg:border-b-0">
					{steps.map((step, index) => {
						const isActive = index === active;
						return (
							<li key={step.title}>
								<button
									type="button"
									onClick={() => setActive(index)}
									aria-pressed={isActive}
									className={cn(
										"flex w-full flex-col items-start border-b border-marketing-border p-6 text-left last:border-b-0 lg:p-8",
										isActive
											? "bg-marketing-bg-elevated"
											: "hover:bg-marketing-bg-elevated/60",
									)}
								>
									<span
										className={cn(
											"font-mono text-xs",
											isActive
												? "text-marketing-signal"
												: "text-marketing-fg-subtle",
										)}
									>
										{String(index + 1).padStart(2, "0")}
									</span>
									<span className="mt-3 font-display text-2xl text-marketing-fg">
										{step.title}
									</span>
									<span className="mt-3 text-sm leading-6 text-marketing-fg-muted">
										{step.body}
									</span>
								</button>
							</li>
						);
					})}
				</ol>
				<div className="p-4 sm:p-6 lg:p-8">
					<p className="sr-only">{current?.title}</p>
					<Figure caption={recetteCaption(locale)}>
						<PathScene scene={active} locale={locale} />
					</Figure>
				</div>
			</div>
		</div>
	);
}
