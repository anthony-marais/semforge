import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

import { appConfig } from "@/config/app.config";
import { authConfig } from "@/config/auth.config";
import { initializeSentry, reportServerError } from "@/lib/sentry/server";

import { applyRequestPolicy } from "./request-policy";

initializeSentry();

export default createServerEntry({
	async fetch(request) {
		try {
			return await applyRequestPolicy(
				request,
				{ site: appConfig.site, cors: authConfig.cors },
				() => handler.fetch(request),
			);
		} catch (error) {
			if (!request.signal.aborted) {
				reportServerError(error);
			}
			throw error;
		}
	},
});
