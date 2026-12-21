import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

import { auth } from "@/lib/auth";
import { ANONYMOUS_ACCOUNT } from "@/lib/auth/account-scope";
import { getSessionForHeaders } from "@/lib/auth/request";

export const getDocumentAccount = createServerFn({ method: "GET" }).handler(
	async () => {
		// The SSR document carries an account identifier. Never share it via a cache.
		setResponseHeader("Cache-Control", "private, no-store");
		const session = await getSessionForHeaders(getRequest().headers);
		return session?.user.id ?? ANONYMOUS_ACCOUNT;
	},
);

export const getTwoFactorChallenge = createServerFn({ method: "GET" }).handler(
	async () => auth.api.getTwoFactorChallenge({ headers: getRequest().headers }),
);

export const hasCurrentSession = createServerFn({ method: "GET" }).handler(
	async () => Boolean(await getSessionForHeaders(getRequest().headers)),
);

export const getBanState = createServerFn({ method: "GET" }).handler(
	async () => {
		const session = await getSessionForHeaders(getRequest().headers);
		if (!session?.user.banned) return null;

		return {
			banReason: session.user.banReason,
			banExpires: session.user.banExpires,
		};
	},
);
