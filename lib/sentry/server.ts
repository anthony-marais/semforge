import * as Sentry from "@sentry/node";

import { env } from "@/lib/env";
import {
	isExpectedTrpcError,
	tagTrpcError,
} from "@/lib/sentry/expected-errors";

export function initializeSentry(): void {
	if (
		env.NODE_ENV === "development" ||
		!env.NEXT_PUBLIC_SENTRY_DSN ||
		Sentry.getClient()
	) {
		return;
	}

	Sentry.init({
		dsn: env.NEXT_PUBLIC_SENTRY_DSN,
		environment: env.NODE_ENV,
		tracesSampleRate: 0.1,
		maxBreadcrumbs: 50,
		sendDefaultPii: false,
		enableLogs: false,
		initialScope: { tags: { runtime: "server" } },
		beforeSend(event, hint) {
			tagTrpcError(event, hint);
			return isExpectedTrpcError(event, hint) ? null : event;
		},
	});
}

export function reportServerError(error: unknown): void {
	if (Sentry.getClient()) {
		Sentry.captureException(error);
	}
}
