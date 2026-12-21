import NiceModal from "@ebay/nice-modal-react";
import type { ReactNode } from "react";

import { SessionProvider } from "@/components/session-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ImpersonationBanner } from "@/components/user/impersonate-banner";
import { appConfig } from "@/config/app.config";
import { ThemeProvider } from "@/hooks/use-theme";
import { TRPCProvider } from "@/trpc/client";
import type { Session } from "@/types/session";

export function SaaSLayout({
	children,
	session,
}: {
	children: ReactNode;
	session: Session;
}) {
	return (
		<ThemeProvider
			attribute="class"
			defaultTheme={appConfig.theme.saas.default}
			disableTransitionOnChange
			enableSystem
			storageKey={appConfig.theme.saas.storageKey}
			themes={[...appConfig.theme.saas.available]}
		>
			<TooltipProvider>
				<TRPCProvider organizationId={session.session.activeOrganizationId}>
					<SessionProvider initialSession={session}>
						<NiceModal.Provider>
							{children}
							<ImpersonationBanner />
						</NiceModal.Provider>
					</SessionProvider>
				</TRPCProvider>
			</TooltipProvider>
			<Toaster position="top-right" />
		</ThemeProvider>
	);
}
