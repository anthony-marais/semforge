"use client";

import { Logo } from "@/components/logo";
import { CookieSettingsButton } from "@/components/marketing/navigation/cookie-banner";
import { MarketingFrame } from "@/components/marketing/primitives/frame";
import Link from "@/components/routing/link";
import { appConfig } from "@/config/app.config";
import { localizeHref, type Localized } from "@/lib/marketing/i18n";
import { useMarketingLocale } from "@/lib/marketing/use-marketing-locale";

type FooterColumn = {
	group: string;
	items: Array<{ title: string; href: string }>;
};

const FOOTER: Localized<{ columns: FooterColumn[]; tagline: string }> = {
	en: {
		tagline: appConfig.tagline,
		columns: [
			{
				group: "Build with us",
				items: [
					{ title: "Offer", href: "/pricing" },
					{ title: "For SaaS teams", href: "/saas" },
					{ title: "Contact", href: "/contact" },
				],
			},
			{
				group: "Dive deeper",
				items: [
					{ title: "The platform", href: "/#platform" },
					{ title: "Concepts", href: "/concepts" },
					{ title: "How it works", href: "/#path" },
					{ title: "Where we are", href: "/#status" },
					{ title: "Channels", href: "/#channels" },
					{ title: "Power BI ready", href: "/concepts#power-bi" },
					{ title: "Security & placement", href: "/security" },
				],
			},
			{
				group: "Company",
				items: [
					{ title: "The project", href: "/about" },
					{ title: "Privacy", href: "/legal/privacy" },
					{ title: "Terms", href: "/legal/terms" },
					{ title: "Cookies", href: "/legal/cookies" },
				],
			},
		],
	},
	fr: {
		tagline: "De vos sources à un chiffre signé.",
		columns: [
			{
				group: "Construire avec nous",
				items: [
					{ title: "Offre", href: "/pricing" },
					{ title: "Pour les éditeurs SaaS", href: "/saas" },
					{ title: "Contact", href: "/contact" },
				],
			},
			{
				group: "Aller plus loin",
				items: [
					{ title: "La plateforme", href: "/#platform" },
					{ title: "Concepts", href: "/concepts" },
					{ title: "Comment ça marche", href: "/#path" },
					{ title: "Où on en est", href: "/#status" },
					{ title: "Canaux", href: "/#channels" },
					{ title: "Prêt pour Power BI", href: "/concepts#power-bi" },
					{ title: "Sécurité et placement", href: "/security" },
				],
			},
			{
				group: "À propos",
				items: [
					{ title: "Le projet", href: "/about" },
					{ title: "Confidentialité", href: "/legal/privacy" },
					{ title: "Conditions", href: "/legal/terms" },
					{ title: "Cookies", href: "/legal/cookies" },
				],
			},
		],
	},
};

export function Footer() {
	const locale = useMarketingLocale();
	const copy = FOOTER[locale];

	return (
		<footer className="border-t border-marketing-border bg-marketing-bg">
			<MarketingFrame className="grid gap-10 px-6 py-16 lg:grid-cols-12 lg:px-10">
				<div className="lg:col-span-4">
					<Link href={localizeHref("/", locale)} className="text-marketing-fg">
						<Logo />
					</Link>
					<p className="mt-4 max-w-xs text-sm leading-6 text-marketing-fg-muted">
						{copy.tagline}
					</p>
				</div>
				<div className="grid gap-8 sm:grid-cols-3 lg:col-span-8">
					{copy.columns.map((column) => (
						<div key={column.group}>
							<p className="font-mono text-xs tracking-[0.14em] text-marketing-fg-subtle uppercase">
								{column.group}
							</p>
							<ul className="mt-4 flex flex-col gap-2">
								{column.items.map((item) => (
									<li key={item.title}>
										<Link
											href={localizeHref(item.href, locale)}
											className="text-sm text-marketing-fg-muted hover:text-marketing-fg"
										>
											{item.title}
										</Link>
									</li>
								))}
							</ul>
						</div>
					))}
				</div>
			</MarketingFrame>
			<div className="border-t border-marketing-border">
				<MarketingFrame className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-marketing-fg-subtle lg:px-10">
					<p>© {appConfig.appName}</p>
					<CookieSettingsButton />
				</MarketingFrame>
			</div>
		</footer>
	);
}
