"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { useSyncExternalStore } from "react";

const KEY = "cookie_consent";
const EVENT = "cookie-consent";

function subscribe(onStoreChange: () => void): () => void {
	window.addEventListener("storage", onStoreChange);
	window.addEventListener(EVENT, onStoreChange);
	return () => {
		window.removeEventListener("storage", onStoreChange);
		window.removeEventListener(EVENT, onStoreChange);
	};
}

function getSnapshot(): boolean {
	return localStorage.getItem(KEY) === "accepted";
}

function getServerSnapshot(): boolean {
	return false;
}

export function notifyCookieConsent(): void {
	window.dispatchEvent(new Event(EVENT));
}

export function ConsentedAnalytics() {
	const isAllowed = useSyncExternalStore(
		subscribe,
		getSnapshot,
		getServerSnapshot,
	);

	if (!isAllowed) return null;

	return (
		<>
			<Analytics />
			<SpeedInsights />
		</>
	);
}
