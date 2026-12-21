import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

import {
	getSessionForHeaders,
	getUserAccountsForHeaders,
} from "@/lib/auth/request";

function readCookie(header: string, name: string): string | undefined {
	const cookie = header.split("; ").find((part) => part.startsWith(`${name}=`));
	return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : undefined;
}

export const getDashboardSession = createServerFn({ method: "GET" }).handler(
	async () => {
		setResponseHeader("Cache-Control", "private, no-store");
		const request = getRequest();
		const session = await getSessionForHeaders(request.headers);
		const cookieHeader = request.headers.get("cookie") ?? "";
		return {
			session,
			sidebarOpen: readCookie(cookieHeader, "sidebar_state") !== "false",
			sidebarWidth: readCookie(cookieHeader, "sidebar_width"),
		};
	},
);

export const getUserHasPassword = createServerFn({ method: "GET" }).handler(
	async () => {
		setResponseHeader("Cache-Control", "private, no-store");
		const headers = getRequest().headers;
		if (!(await getSessionForHeaders(headers))) return false;
		const accounts = await getUserAccountsForHeaders(headers);
		return (
			accounts?.some((account) => account.providerId === "credential") ?? false
		);
	},
);
