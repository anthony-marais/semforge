"use client";

import * as React from "react";

import { useCallbackRef } from "@/hooks/use-callback-ref";

export type UseMediaQueryOptions = {
	fallback?: boolean;
	ssr?: boolean;
	getWindow?: () => typeof window;
};

export function useMediaQuery(
	query: string,
	options: UseMediaQueryOptions = {},
): boolean {
	const { fallback, ssr = true, getWindow } = options;
	const getWin = useCallbackRef(getWindow);

	const subscribe = React.useCallback(
		(onStoreChange: () => void) => {
			const win = getWin() ?? window;
			const mediaQuery = win.matchMedia(query);
			const handler = () => onStoreChange();
			try {
				mediaQuery.addEventListener("change", handler);
				return () => mediaQuery.removeEventListener("change", handler);
			} catch {
				mediaQuery.addListener(handler);
				return () => mediaQuery.removeListener(handler);
			}
		},
		[getWin, query],
	);

	const getSnapshot = React.useCallback(() => {
		const win = getWin() ?? window;
		return win.matchMedia(query).matches;
	}, [getWin, query]);

	const getServerSnapshot = React.useCallback(() => {
		if (!ssr) {
			const win = getWin() ?? window;
			return win.matchMedia?.(query)?.matches ?? !!fallback;
		}
		return !!fallback;
	}, [fallback, getWin, query, ssr]);

	return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
