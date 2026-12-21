import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Centered column with vertical rails. */
export function MarketingFrame({
	children,
	className,
	bordered = false,
}: {
	children: ReactNode;
	className?: string;
	bordered?: boolean;
}) {
	return (
		<div
			className={cn(
				"marketing-frame mx-auto w-full max-w-7xl",
				bordered && "border-x border-marketing-border",
				className,
			)}
		>
			{children}
		</div>
	);
}
