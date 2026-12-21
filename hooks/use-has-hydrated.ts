import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Keep JavaScript-only form actions disabled until hydration attaches handlers. */
export function useHasHydrated(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => true,
		() => false,
	);
}
