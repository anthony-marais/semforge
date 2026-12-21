"use client";

import { ThemeToggle } from "@/components/ui/custom/theme-toggle";
import { cn } from "@/lib/utils";

import { useHasCookieBanner } from "./cookie-banner";
import { ReturnToTop } from "./return-to-top";

export function MarketingCornerControls() {
	const hasCookieBanner = useHasCookieBanner();

	return (
		<div
			className={cn(
				"fixed right-4 z-50 flex flex-col items-end gap-2",
				hasCookieBanner ? "bottom-44 sm:bottom-4" : "bottom-4",
			)}
		>
			<ReturnToTop />
			<ThemeToggle className="size-11 rounded-md" themeArea="marketing" />
		</div>
	);
}
