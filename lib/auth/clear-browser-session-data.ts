import { appConfig } from "@/config/app.config";

const DEVICE_PREFERENCES = [
	"theme",
	appConfig.theme.marketing.storageKey,
	appConfig.theme.saas.storageKey,
	"cookie_consent",
];

function clearStorage(
	getStorage: () => Storage,
	preserve: readonly string[] = [],
): void {
	let storage: Storage;
	try {
		storage = getStorage();
	} catch {
		return;
	}
	const preferences = new Map<string, string>();
	for (const key of preserve) {
		try {
			const value = storage.getItem(key);
			if (value !== null) preferences.set(key, value);
		} catch {
			// An unreadable preference must not stop private-data cleanup.
		}
	}
	try {
		storage.clear();
	} catch {
		// Storage can be disabled or read-only. Logout must still complete.
	}
	for (const [key, value] of preferences) {
		try {
			storage.setItem(key, value);
		} catch {
			// Restore other preferences even when one write fails.
		}
	}
}

/** Best-effort cleanup; browser storage availability is not an auth dependency. */
export function clearBrowserSessionData(): void {
	if (typeof window === "undefined") return;
	clearStorage(() => window.localStorage, DEVICE_PREFERENCES);
	clearStorage(() => window.sessionStorage);
}
