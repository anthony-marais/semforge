"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSyncExternalStore } from "react";

import { notifyCookieConsent } from "@/components/consented-analytics";
import Link from "@/components/routing/link";
import { Button } from "@/components/ui/button";
import { localizeHref, type Localized } from "@/lib/marketing/i18n";
import { useMarketingLocale } from "@/lib/marketing/use-marketing-locale";

const KEY = "cookie_consent";
const EVENT = "cookie-consent";

const COPY: Localized<{
	body: string;
	more: string;
	deny: string;
	accept: string;
	settings: string;
}> = {
	en: {
		body: "Essential storage keeps the session and the theme. By accepting you also allow audience measurement.",
		more: "Learn more",
		deny: "Deny",
		accept: "Accept",
		settings: "Cookie settings",
	},
	fr: {
		body: "Le stockage essentiel garde la session et le thème. En acceptant, vous autorisez aussi la mesure d’audience.",
		more: "En savoir plus",
		deny: "Refuser",
		accept: "Accepter",
		settings: "Réglages cookies",
	},
};

function subscribe(onStoreChange: () => void): () => void {
	window.addEventListener("storage", onStoreChange);
	window.addEventListener(EVENT, onStoreChange);
	return () => {
		window.removeEventListener("storage", onStoreChange);
		window.removeEventListener(EVENT, onStoreChange);
	};
}

function getSnapshot(): boolean {
	return !localStorage.getItem(KEY);
}

function getServerSnapshot(): boolean {
	return false;
}

function writeConsent(value: "accepted" | "denied"): void {
	localStorage.setItem(KEY, value);
	notifyCookieConsent();
}

export function useHasCookieBanner(): boolean {
	return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function CookieBanner(): React.JSX.Element {
	const locale = useMarketingLocale();
	const copy = COPY[locale];
	const showBanner = useSyncExternalStore(
		subscribe,
		getSnapshot,
		getServerSnapshot,
	);

	return (
		<AnimatePresence>
			{showBanner && (
				<motion.div
					initial={{ opacity: 0, y: 50 }}
					animate={{
						opacity: 1,
						y: 0,
						transition: {
							duration: 0.3,
							delay: 2,
						},
					}}
					exit={{
						opacity: 0,
						y: 50,
						transition: {
							duration: 0.3,
						},
					}}
					className="fixed inset-x-2 bottom-2 z-50 rounded-xl sm:right-auto sm:bottom-4 sm:left-4 sm:max-w-sm"
				>
					<div className="rounded-xl border bg-background p-4 shadow-lg">
						<p className="mb-3 text-sm">
							{copy.body}{" "}
							<Link
								href={localizeHref("/legal/cookies", locale)}
								className="underline hover:text-primary"
							>
								{copy.more}
							</Link>
						</p>
						<div className="flex flex-row gap-2">
							<Button
								type="button"
								variant="outline"
								className="w-1/2"
								onClick={() => writeConsent("denied")}
							>
								{copy.deny}
							</Button>
							<Button
								type="button"
								variant="default"
								className="w-1/2"
								onClick={() => writeConsent("accepted")}
							>
								{copy.accept}
							</Button>
						</div>
					</div>
				</motion.div>
			)}
		</AnimatePresence>
	);
}

export function CookieSettingsButton({ className }: { className?: string }) {
	const locale = useMarketingLocale();
	const copy = COPY[locale];

	return (
		<button
			type="button"
			onClick={() => {
				localStorage.removeItem(KEY);
				notifyCookieConsent();
			}}
			className={className ?? "underline-offset-2 hover:underline"}
		>
			{copy.settings}
		</button>
	);
}
