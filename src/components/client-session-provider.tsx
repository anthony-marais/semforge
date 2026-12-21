import { useCallback, useEffect, useState, type ReactNode } from "react";

import { SessionContext } from "@/hooks/use-session";
import { authClient } from "@/lib/auth/client";
import type { Session } from "@/types/session";

export function ClientSessionProvider({ children }: { children: ReactNode }) {
	const [session, setSession] = useState<Session | null>(null);
	const [loaded, setLoaded] = useState(false);
	const reloadSession = useCallback(async () => {
		const result = await authClient.getSession();
		if (result.error) {
			throw new Error(result.error.message || "Failed to fetch session");
		}
		setSession(result.data);
		setLoaded(true);
	}, []);

	useEffect(() => {
		let cancelled = false;
		void reloadSession().catch(() => {
			if (!cancelled) setLoaded(true);
		});
		return () => {
			cancelled = true;
		};
	}, [reloadSession]);

	return (
		<SessionContext.Provider
			value={{
				loaded,
				session: session?.session ?? null,
				user: session?.user ?? null,
				reloadSession,
			}}
		>
			{children}
		</SessionContext.Provider>
	);
}
