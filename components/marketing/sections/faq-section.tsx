"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { useState } from "react";

import { MarketingFrame } from "@/components/marketing/primitives/frame";

type FaqItem = {
	question: string;
	answer: string;
};

export function FaqSection({
	content,
}: {
	content: { headline: string; items: FaqItem[] };
}) {
	const { items, headline } = content;
	const [openIndex, setOpenIndex] = useState<number | null>(null);

	return (
		<section id="faq" className="scroll-mt-14 py-16 lg:py-24">
			<MarketingFrame className="grid gap-12 px-6 lg:grid-cols-2 lg:px-10">
				<h2 className="tracking-display-tight font-display text-4xl text-marketing-fg sm:text-5xl">
					{headline}
				</h2>
				<div className="border-t border-marketing-border">
					{items.map((item, index) => {
						const isOpen = openIndex === index;
						return (
							<div
								key={item.question}
								className="border-b border-marketing-border"
							>
								<button
									type="button"
									onClick={() => setOpenIndex(isOpen ? null : index)}
									className="flex w-full cursor-pointer items-start justify-between gap-6 py-4 text-left text-base leading-7 text-marketing-fg"
								>
									{item.question}
									<span className="mt-1 shrink-0">
										{isOpen ? (
											<MinusIcon className="size-3.5" strokeWidth={1} />
										) : (
											<PlusIcon className="size-3.5" strokeWidth={1} />
										)}
									</span>
								</button>
								{isOpen ? (
									<p className="pb-4 text-sm leading-6 text-marketing-fg-muted">
										{item.answer}
									</p>
								) : null}
							</div>
						);
					})}
				</div>
			</MarketingFrame>
		</section>
	);
}
