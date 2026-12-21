"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { authConfig } from "@/config/auth.config";
import { ACCOUNT_CHANGED_MESSAGE } from "@/lib/auth/account-scope";
import { clearBrowserSessionData } from "@/lib/auth/clear-browser-session-data";
import { authClient } from "@/lib/auth/client";
import { getSafeRedirectPath } from "@/lib/auth/redirect";

export function useSignOut() {
	const queryClient = useQueryClient();
	const pending = useRef(false);
	const [isSigningOut, setIsSigningOut] = useState(false);
	const signOut = useCallback(async (): Promise<void> => {
		if (pending.current) return;
		pending.current = true;
		setIsSigningOut(true);
		try {
			const { error } = await authClient.signOut();
			if (error) throw error;
			queryClient.clear();
			clearBrowserSessionData();
			window.location.href = getSafeRedirectPath(
				authConfig.redirectAfterLogout,
				"/auth/sign-in",
			);
		} catch (error) {
			const accountChanged =
				error &&
				typeof error === "object" &&
				"code" in error &&
				error.code === "ACTIVE_ACCOUNT_CHANGED";
			toast.error(
				accountChanged
					? ACCOUNT_CHANGED_MESSAGE
					: "Could not sign out. Please try again.",
			);
			pending.current = false;
			setIsSigningOut(false);
		}
	}, [queryClient]);
	return { signOut, isSigningOut };
}
