"use client";

import { useCallback, useEffect } from "react";

import {
	usePathname,
	useRouter,
	useSearchParams,
} from "@/hooks/use-app-navigation";
import {
	type DomainRow,
	hrefWithDomain,
	resolveViewedDomain,
} from "@/lib/semforge/domain";
import { trpc } from "@/trpc/client";

const STORAGE_KEY = "semforge.viewedDomain";

function readStoredDomain(): string | null {
	if (typeof window === "undefined") return null;
	try {
		return window.sessionStorage.getItem(STORAGE_KEY);
	} catch {
		return null;
	}
}

function writeStoredDomain(domain: string) {
	if (typeof window === "undefined") return;
	try {
		window.sessionStorage.setItem(STORAGE_KEY, domain);
	} catch {
		// Private mode can block sessionStorage. The URL still carries the domain.
	}
}

export function useDomainRows(): DomainRow[] {
	const domains = trpc.semforge.domains.useQuery(undefined, { retry: false });
	return (domains.data as DomainRow[] | undefined) ?? [];
}

export function useActiveDomain(): string {
	const searchParams = useSearchParams();
	const rows = useDomainRows();
	return resolveViewedDomain(searchParams.get("domain"), rows);
}

export function useSetActiveDomain(): (domain: string) => void {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	return useCallback(
		(domain: string) => {
			writeStoredDomain(domain);
			const params = new URLSearchParams(searchParams.toString());
			params.set("domain", domain);
			void router.replace(`${pathname}?${params.toString()}`);
		},
		[pathname, router, searchParams],
	);
}

export function useDomainHref(href: string): string {
	const domain = useActiveDomain();
	return hrefWithDomain(href, domain);
}

export function useSyncViewedDomain() {
	const domain = useActiveDomain();
	const searchParams = useSearchParams();
	const setDomain = useSetActiveDomain();
	const urlDomain = searchParams.get("domain");

	useEffect(() => {
		const stored = readStoredDomain();
		if (!urlDomain && stored && stored !== domain) {
			setDomain(stored);
			return;
		}
		writeStoredDomain(domain);
		if (urlDomain === domain) return;
		setDomain(domain);
	}, [domain, setDomain, urlDomain]);
}
