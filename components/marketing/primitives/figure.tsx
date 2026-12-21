import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Figure({
	caption,
	children,
	className,
}: {
	caption?: string;
	children: ReactNode;
	className?: string;
}) {
	return (
		<figure className={cn("marketing-surface overflow-hidden", className)}>
			{children}
			{caption ? (
				<figcaption className="border-t border-marketing-border px-4 py-3 font-mono text-[11px] tracking-[0.08em] text-marketing-fg-subtle uppercase">
					{caption}
				</figcaption>
			) : null}
		</figure>
	);
}

export function WindowChrome({
	title,
	trailing,
}: {
	title: string;
	trailing?: ReactNode;
}) {
	return (
		<div className="flex items-center gap-3 border-b border-marketing-border px-4 py-3">
			<div className="flex gap-1.5" aria-hidden>
				<span className="size-2 rounded-full bg-marketing-border-strong" />
				<span className="size-2 rounded-full bg-marketing-border-strong" />
				<span className="size-2 rounded-full bg-marketing-border-strong" />
			</div>
			<p className="min-w-0 flex-1 truncate font-mono text-xs tracking-wide text-marketing-fg-subtle">
				{title}
			</p>
			{trailing}
		</div>
	);
}
