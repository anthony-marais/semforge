import {
	createRootRoute,
	HeadContent,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ConsentedAnalytics } from "@/components/consented-analytics";
import { ErrorPage } from "@/components/error-page";
import NotFound from "@/components/not-found";
import { appConfig } from "@/config/app.config";
import {
	ANONYMOUS_ACCOUNT,
	EXPECTED_ACCOUNT_HEADER,
} from "@/lib/auth/account-scope";
import { getAccountScopeHeaders } from "@/lib/auth/account-scope-client";

import { getDocumentAccount } from "../server/auth-state";

import "../globals.css";
import "cropperjs/dist/cropper.css";

export const Route = createRootRoute({
	beforeLoad: async () => ({
		documentAccount: import.meta.env.SSR
			? await getDocumentAccount()
			: (getAccountScopeHeaders()[EXPECTED_ACCOUNT_HEADER] ??
				ANONYMOUS_ACCOUNT),
	}),
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: appConfig.appName },
			{ name: "description", content: appConfig.description },
			{ property: "og:title", content: appConfig.appName },
			{ property: "og:description", content: appConfig.description },
			{ property: "og:image", content: "/og-image" },
		],
		links: [
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
			{ rel: "icon", href: "/favicon.ico" },
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
		],
	}),
	component: Root,
	notFoundComponent: NotFound,
	errorComponent: ({ error, reset }) => (
		<ErrorPage
			error={error instanceof Error ? error : new Error("Unexpected error")}
			reset={reset}
		/>
	),
});

function Root() {
	return (
		<Document>
			<Outlet />
		</Document>
	);
}

function Document({ children }: { children: ReactNode }) {
	const { documentAccount } = Route.useRouteContext();
	return (
		<html
			data-auth-account={documentAccount}
			lang="en"
			className="dark size-full min-h-screen"
			suppressHydrationWarning
		>
			<head>
				<HeadContent />
			</head>
			<body className="size-full min-h-screen bg-background text-foreground antialiased">
				{children}
				<ConsentedAnalytics />
				<Scripts />
			</body>
		</html>
	);
}
