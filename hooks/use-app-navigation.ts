import {
	useLocation,
	useRouter as useTanStackRouter,
} from "@tanstack/react-router";
import { useMemo } from "react";

export function usePathname(): string {
	return useLocation({ select: (location) => location.pathname });
}

export function useSearchParams(): URLSearchParams {
	const search = useLocation({ select: (location) => location.searchStr });
	return new URLSearchParams(search);
}

export function useRouter() {
	const router = useTanStackRouter();

	return useMemo(
		() => ({
			push: (href: string) => router.navigate({ to: href as "/" }),
			replace: (href: string) =>
				router.navigate({ to: href as "/", replace: true }),
			refresh: () => router.invalidate(),
			back: () => router.history.back(),
			forward: () => router.history.forward(),
		}),
		[router],
	);
}
