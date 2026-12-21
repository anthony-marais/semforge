const AUTH_REQUEST_TIMEOUT_MS = 15_000;

/** Bound the network and response body, not passkey or other user prompts. */
export async function fetchAuthResponse(
	input: RequestInfo | URL,
	options?: RequestInit,
	milliseconds = AUTH_REQUEST_TIMEOUT_MS,
): Promise<Response> {
	const callerSignal =
		options?.signal ?? (input instanceof Request ? input.signal : undefined);
	if (callerSignal?.aborted)
		throw callerSignal.reason ?? new DOMException("Aborted", "AbortError");
	const controller = new AbortController();
	let rejectStopped: (reason: unknown) => void = () => {};
	const stopped = new Promise<never>((_resolve, reject) => {
		rejectStopped = reject;
	});
	const abort = (): void => {
		const reason: unknown =
			callerSignal?.reason ?? new DOMException("Aborted", "AbortError");
		controller.abort(reason);
		rejectStopped(reason);
	};
	const timer = setTimeout(() => {
		if (controller.signal.aborted) return;
		const error = new Error(
			"The server took too long to respond. Check your connection and try again.",
		);
		controller.abort(error);
		rejectStopped(error);
	}, milliseconds);
	callerSignal?.addEventListener("abort", abort, { once: true });
	try {
		const complete = async (): Promise<Response> => {
			const response = await fetch(input, {
				...options,
				signal: controller.signal,
			});
			// Keep the original response, metadata and unread body for Better Auth.
			await response.clone().arrayBuffer();
			return response;
		};
		return await Promise.race([complete(), stopped]);
	} finally {
		clearTimeout(timer);
		callerSignal?.removeEventListener("abort", abort);
	}
}
