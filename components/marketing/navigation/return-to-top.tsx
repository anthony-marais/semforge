"use client";

import { ArrowUpIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMarketingLocale } from "@/lib/marketing/use-marketing-locale";

const SHOW_AFTER_PX = 320;

const LABEL = {
	en: "Return to top",
	fr: "Retour en haut",
} as const;

function subscribeToScroll(onStoreChange: () => void): () => void {
	window.addEventListener("scroll", onStoreChange, { passive: true });
	window.addEventListener("resize", onStoreChange);
	return () => {
		window.removeEventListener("scroll", onStoreChange);
		window.removeEventListener("resize", onStoreChange);
	};
}

function getHasScrolled(): boolean {
	return window.scrollY > SHOW_AFTER_PX;
}

function getServerHasScrolled(): boolean {
	return false;
}

function scrollToTop(): void {
	const prefersReducedMotion = window.matchMedia(
		"(prefers-reduced-motion: reduce)",
	).matches;
	window.scrollTo({
		top: 0,
		behavior: prefersReducedMotion ? "auto" : "smooth",
	});
	document.getElementById("main")?.focus({ preventScroll: true });
}

export function ReturnToTop() {
	const locale = useMarketingLocale();
	const hasScrolled = useSyncExternalStore(
		subscribeToScroll,
		getHasScrolled,
		getServerHasScrolled,
	);

	if (!hasScrolled) return null;

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					aria-label={LABEL[locale]}
					onClick={scrollToTop}
					className="inline-flex size-11 items-center justify-center rounded-md border border-marketing-border-strong bg-marketing-bg-elevated text-marketing-fg transition-colors hover:bg-marketing-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marketing-signal active:scale-[0.98] motion-reduce:active:scale-100"
				>
					<ArrowUpIcon className="size-5 shrink-0" aria-hidden="true" />
				</button>
			</TooltipTrigger>
			<TooltipContent side="left">{LABEL[locale]}</TooltipContent>
		</Tooltip>
	);
}
