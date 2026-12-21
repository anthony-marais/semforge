import { createMiddleware, createStart } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import {
	ACCOUNT_CHANGED_MESSAGE,
	EXPECTED_ACCOUNT_HEADER,
	matchesAccountScope,
} from "@/lib/auth/account-scope";
import { getAccountScopeHeaders } from "@/lib/auth/account-scope-client";
import { getSessionForHeaders } from "@/lib/auth/request";

const accountScopeMiddleware = createMiddleware({ type: "function" })
	.client(({ next }) => next({ headers: getAccountScopeHeaders() }))
	.server(async ({ next }) => {
		const headers = getRequest().headers;
		const expected = headers.get(EXPECTED_ACCOUNT_HEADER);
		if (expected !== null) {
			const session = await getSessionForHeaders(headers);
			if (session && !matchesAccountScope(expected, session.user.id)) {
				throw new Error(ACCOUNT_CHANGED_MESSAGE);
			}
		}
		return next();
	});

export const startInstance = createStart(() => ({
	functionMiddleware: [accountScopeMiddleware],
}));
