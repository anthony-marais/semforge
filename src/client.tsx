import * as Sentry from "@sentry/react";
import { StartClient } from "@tanstack/react-start/client";
import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";

import { getAccountScopeHeaders } from "@/lib/auth/account-scope-client";
import { env } from "@/lib/env";

// Pin the SSR identity before the router can load data after a client navigation.
getAccountScopeHeaders();

if (import.meta.env.PROD && env.NEXT_PUBLIC_SENTRY_DSN) {
	Sentry.init({
		dsn: env.NEXT_PUBLIC_SENTRY_DSN,
		environment: import.meta.env.MODE,
		tracesSampleRate: 0.1,
		maxBreadcrumbs: 30,
		sendDefaultPii: false,
		enableLogs: false,
		integrations: [
			Sentry.browserTracingIntegration(),
			Sentry.replayIntegration(),
		],
		replaysSessionSampleRate: 0.1,
		replaysOnErrorSampleRate: 1,
	});
}

hydrateRoot(
	document,
	<StrictMode>
		<StartClient />
	</StrictMode>,
);
