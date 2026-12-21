"use client";

import * as React from "react";

export function useCallbackRef<T extends (...args: unknown[]) => unknown>(
	callback: T | undefined,
) {
	const callbackRef = React.useRef(callback);

	React.useEffect(() => {
		callbackRef.current = callback;
	});

	const callbackRefInvoker = React.useCallback((...args: unknown[]) => {
		return callbackRef.current?.(...args);
	}, []);

	return callbackRefInvoker as T;
}
