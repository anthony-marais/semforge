import NiceModal from "@ebay/nice-modal-react";
import { RootProvider } from "fumadocs-ui/provider/tanstack";
import { useEffect, type ReactNode } from "react";

import { CookieBanner } from "@/components/marketing/navigation/cookie-banner";
import { MarketingCornerControls } from "@/components/marketing/navigation/corner-controls";
import { Footer } from "@/components/marketing/navigation/footer";
import { Header } from "@/components/marketing/navigation/header";
import { SkipLink } from "@/components/marketing/navigation/skip-link";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { appConfig } from "@/config/app.config";
import { ThemeProvider } from "@/hooks/use-theme";
import { useMarketingLocale } from "@/lib/marketing/use-marketing-locale";
import { TRPCProvider } from "@/trpc/client";

import { ClientSessionProvider } from "./client-session-provider";

function MarketingChrome({ children }: { children: ReactNode }) {
	const locale = useMarketingLocale();

	useEffect(() => {
		document.documentElement.lang = locale;
	}, [locale]);

	return (
		<div
			lang={locale}
			className="font-display-headings bg-marketing-bg text-marketing-fg"
		>
			<SkipLink />
			<Header />
			<main id="main" tabIndex={-1} className="min-h-screen outline-none">
				{children}
			</main>
			<Footer />
		</div>
	);
}

export function MarketingLayout({ children }: { children: ReactNode }) {
	return (
		<ThemeProvider
			attribute="class"
			defaultTheme={appConfig.theme.marketing.default}
			disableTransitionOnChange
			enableSystem
			storageKey={appConfig.theme.marketing.storageKey}
			themes={[...appConfig.theme.marketing.available]}
		>
			<RootProvider>
				<TooltipProvider>
					<TRPCProvider>
						<ClientSessionProvider>
							<NiceModal.Provider>
								<MarketingChrome>{children}</MarketingChrome>
								<MarketingCornerControls />
								<CookieBanner />
							</NiceModal.Provider>
						</ClientSessionProvider>
					</TRPCProvider>
				</TooltipProvider>
				<Toaster position="top-right" />
			</RootProvider>
		</ThemeProvider>
	);
}
