import type { ReactNode } from "react";

import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { cn } from "@/lib/utils";

/** Kicker, display title, and optional lead at the top of a section. */
export function SectionHead({
	kicker,
	title,
	lead,
	className,
}: {
	kicker?: string;
	title: ReactNode;
	lead?: ReactNode;
	className?: string;
}) {
	return (
		<MarketingFrame
			className={cn(
				"grid gap-x-12 gap-y-6 px-6 lg:grid-cols-12 lg:items-end lg:px-10",
				className,
			)}
		>
			<div className="lg:col-span-8">
				{kicker ? (
					<p className="marketing-kicker marketing-index mb-4">{kicker}</p>
				) : null}
				<h2 className="tracking-display-tight max-w-4xl font-display text-4xl text-balance text-marketing-fg sm:text-5xl sm:leading-[1.05] lg:text-6xl lg:leading-[1.02]">
					{title}
				</h2>
			</div>
			{lead ? (
				<p className="max-w-md text-base leading-7 text-pretty text-marketing-fg-muted lg:col-span-4 lg:pb-2">
					{lead}
				</p>
			) : null}
		</MarketingFrame>
	);
}

/** Centered `h1` block that opens every secondary marketing page. */
export function PageHero({
	id,
	kicker,
	title,
	lead,
	children,
}: {
	id: string;
	kicker?: string;
	title: ReactNode;
	lead: ReactNode;
	children?: ReactNode;
}) {
	return (
		<section className="pt-24 pb-12 lg:pb-16" id={id}>
			<div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 text-center lg:px-10">
				{kicker ? <p className="marketing-kicker">{kicker}</p> : null}
				<h1 className="font-display text-5xl tracking-tight text-balance text-marketing-fg sm:text-6xl sm:leading-[1.05] lg:text-7xl lg:leading-[1]">
					{title}
				</h1>
				<p className="max-w-xl text-lg leading-8 text-pretty text-marketing-fg-muted">
					{lead}
				</p>
				{children}
			</div>
		</section>
	);
}
