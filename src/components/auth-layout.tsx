import NiceModal from "@ebay/nice-modal-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { Logo } from "@/components/logo";
import Link from "@/components/routing/link";
import { ThemeToggle } from "@/components/ui/custom/theme-toggle";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { appConfig } from "@/config/app.config";
import { ThemeProvider } from "@/hooks/use-theme";

import { ClientSessionProvider } from "./client-session-provider";

export function AuthLayout({ children }: { children: ReactNode }) {
	const [queryClient] = useState(() => new QueryClient());

	return (
		<ThemeProvider
			attribute="class"
			defaultTheme={appConfig.theme.saas.default}
			disableTransitionOnChange
			enableSystem
			storageKey={appConfig.theme.saas.storageKey}
			themes={[...appConfig.theme.saas.available]}
		>
			<QueryClientProvider client={queryClient}>
				<TooltipProvider>
					<NiceModal.Provider>
						<ClientSessionProvider>
							<main className="h-screen bg-background px-4">
								<div className="mx-auto w-full max-w-sm min-w-[320px] space-y-6 py-12">
									<Link className="mx-auto block w-fit" href="/">
										<Logo />
									</Link>
									{children}
								</div>
								<ThemeToggle className="fixed right-2 bottom-2 rounded-full" />
							</main>
						</ClientSessionProvider>
					</NiceModal.Provider>
				</TooltipProvider>
				<Toaster position="top-right" />
			</QueryClientProvider>
		</ThemeProvider>
	);
}
