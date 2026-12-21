"use client";

import NProgress from "nprogress";
import * as React from "react";

import { usePathname, useRouter } from "@/hooks/use-app-navigation";

export function useProgressRouter() {
	const router = useRouter();
	const pathname = usePathname();

	React.useEffect(() => {
		NProgress.done();
	}, [pathname]);

	const replace = React.useCallback(
		(href: string) => {
			if (href !== pathname) {
				NProgress.start();
			}
			void router.replace(href);
		},
		[router, pathname],
	);

	const push = React.useCallback(
		(href: string) => {
			if (href !== pathname) {
				NProgress.start();
			}
			void router.push(href);
		},
		[router, pathname],
	);

	return {
		...router,
		replace,
		push,
	};
}
