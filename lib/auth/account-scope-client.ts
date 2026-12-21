import { EXPECTED_ACCOUNT_HEADER } from "@/lib/auth/account-scope";

// Each browser document pins its initial identity. Never store an SSR user's
// identity in module state or silently adopt a session discovered by a stale tab.
const documentScopes = new WeakMap<Document, string>();

export function getAccountScopeHeaders(): Record<string, string> {
	if (typeof document === "undefined") return {};
	let account = documentScopes.get(document);
	if (account === undefined) {
		account =
			document.documentElement.getAttribute("data-auth-account") ?? undefined;
		if (account === undefined) return {};
		documentScopes.set(document, account);
	}
	return { [EXPECTED_ACCOUNT_HEADER]: account };
}

export function withAccountScope(
	input: RequestInfo | URL,
	options?: RequestInit,
): RequestInit {
	const headers = new Headers(
		input instanceof Request ? input.headers : undefined,
	);
	new Headers(options?.headers).forEach((value, key) =>
		headers.set(key, value),
	);
	if (typeof window !== "undefined") {
		const url = new URL(
			input instanceof Request ? input.url : String(input),
			window.location.origin,
		);
		if (url.origin === window.location.origin) {
			for (const [key, value] of Object.entries(getAccountScopeHeaders()))
				headers.set(key, value);
		}
	}
	return { ...options, headers };
}
