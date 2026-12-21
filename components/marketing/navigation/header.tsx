"use client";

import { MenuIcon, XIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Logo } from "@/components/logo";
import Link from "@/components/routing/link";
import {
	NavigationMenu,
	NavigationMenuContent,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { usePathname } from "@/hooks/use-app-navigation";
import { useSession } from "@/hooks/use-session";
import {
	isTranslatedPath,
	localePath,
	localizeHref,
	stripLocale,
	type MarketingLocale,
} from "@/lib/marketing/i18n";
import { useMarketingLocale } from "@/lib/marketing/use-marketing-locale";
import { cn } from "@/lib/utils";

import { NAV, type NavLink } from "./header-nav";

const trigger =
	"h-9 rounded-md bg-transparent px-3 text-sm text-marketing-fg-muted transition-colors hover:bg-marketing-fg/5 hover:text-marketing-fg data-popup-open:bg-marketing-fg/5 data-popup-open:text-marketing-fg";

function NavIndex({ n, children }: { n: number; children: ReactNode }) {
	return (
		<span className="inline-flex items-baseline gap-1.5">
			<span
				aria-hidden
				className="font-mono text-[10px] tracking-[0.08em] text-marketing-fg-subtle"
			>
				{String(n).padStart(2, "0")}
			</span>
			{children}
		</span>
	);
}

function localizeLinks(links: NavLink[], locale: MarketingLocale): NavLink[] {
	return links.map((link) => ({
		...link,
		href: localizeHref(link.href, locale),
	}));
}

function switchHref(pathname: string, locale: MarketingLocale): string {
	const target: MarketingLocale = locale === "en" ? "fr" : "en";
	const path = stripLocale(pathname);
	return localePath(isTranslatedPath(path) ? path : "/", target);
}

function NavGroup({
	label,
	index,
	links,
}: {
	label: string;
	index: number;
	links: NavLink[];
}) {
	return (
		<NavigationMenuItem>
			<NavigationMenuTrigger className={trigger}>
				<NavIndex n={index}>{label}</NavIndex>
			</NavigationMenuTrigger>
			<NavigationMenuContent className="w-[560px]! max-w-[calc(100vw-3rem)]!">
				<ul className="grid w-full gap-1 p-3 md:grid-cols-2">
					{links.map((link) => (
						<li key={link.title}>
							<NavigationMenuLink asChild>
								<Link
									href={link.href}
									className="flex flex-col gap-1 rounded-md p-3 hover:bg-marketing-bg-elevated"
								>
									<span className="text-sm text-marketing-fg">
										{link.title}
									</span>
									<span className="text-xs leading-5 text-marketing-fg-muted">
										{link.description}
									</span>
								</Link>
							</NavigationMenuLink>
						</li>
					))}
				</ul>
			</NavigationMenuContent>
		</NavigationMenuItem>
	);
}

export function Header() {
	const pathname = usePathname();
	const locale = useMarketingLocale();
	const nav = NAV[locale];
	const { labels } = nav;
	const productLinks = localizeLinks(nav.product, locale);
	const solutionLinks = localizeLinks(nav.solutions, locale);
	const resourceLinks = localizeLinks(nav.resources, locale);
	const offerHref = localizeHref("/pricing", locale);
	const contactHref = localizeHref("/contact", locale);
	const homeHref = localePath("/", locale);
	const path = stripLocale(pathname);
	const isPackPage = path === "/saas" || path === "/pricing";
	const pilotLabel = isPackPage ? labels.pilotPack : labels.pilot;
	const [menuPath, setMenuPath] = useState<string | null>(null);
	const menuOpen = menuPath === pathname;
	const { user, loaded } = useSession();

	useEffect(() => {
		document.body.style.overflow = menuOpen ? "hidden" : "";
		return () => {
			document.body.style.overflow = "";
		};
	}, [menuOpen]);

	return (
		<header
			className="sticky top-0 z-50 border-b border-marketing-border bg-marketing-bg/90 backdrop-blur-md"
			id="navbar"
		>
			<nav>
				<div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-6 lg:px-10">
					<Link
						href={homeHref}
						className="inline-flex items-center text-marketing-fg"
						aria-label={`${labels.home}`}
					>
						<Logo />
					</Link>

					<div className="hidden flex-1 items-center lg:flex">
						<NavigationMenu>
							<NavigationMenuList>
								<NavGroup
									label={labels.product}
									index={1}
									links={productLinks}
								/>
								<NavGroup
									label={labels.solutions}
									index={2}
									links={solutionLinks}
								/>
								<NavigationMenuItem>
									<NavigationMenuLink asChild>
										<Link
											href={offerHref}
											className={cn(trigger, "inline-flex items-center")}
										>
											<NavIndex n={3}>{labels.offer}</NavIndex>
										</Link>
									</NavigationMenuLink>
								</NavigationMenuItem>
								<NavGroup
									label={labels.resources}
									index={4}
									links={resourceLinks}
								/>
							</NavigationMenuList>
						</NavigationMenu>
					</div>

					<div className="hidden items-center gap-2 lg:flex">
						<Link
							href={switchHref(pathname, locale)}
							className="px-2 text-xs text-marketing-fg-muted hover:text-marketing-fg"
							aria-label={labels.switchLabel}
						>
							{labels.switchTo}
						</Link>
						{loaded && user ? (
							<Link
								href="/dashboard"
								className="marketing-btn marketing-btn-ghost h-9"
							>
								{labels.workspace}
							</Link>
						) : (
							<Link
								href="/auth/sign-in"
								className="px-3 text-sm text-marketing-fg-muted hover:text-marketing-fg"
							>
								{labels.logIn}
							</Link>
						)}
						<Link
							href={contactHref}
							className="marketing-btn marketing-btn-primary h-9"
						>
							{labels.pilotShort}
						</Link>
					</div>

					<button
						type="button"
						className="inline-flex size-9 items-center justify-center text-marketing-fg lg:hidden"
						aria-expanded={menuOpen}
						aria-label={menuOpen ? labels.closeMenu : labels.openMenu}
						onClick={() =>
							setMenuPath((current) => (current === pathname ? null : pathname))
						}
					>
						{menuOpen ? (
							<XIcon className="size-5" />
						) : (
							<MenuIcon className="size-5" />
						)}
					</button>
				</div>
			</nav>

			{menuOpen ? (
				<div className="border-t border-marketing-border bg-marketing-bg px-6 py-6 lg:hidden">
					<div className="flex flex-col gap-6">
						{[
							{ label: labels.product, links: productLinks },
							{ label: labels.solutions, links: solutionLinks },
							{ label: labels.resources, links: resourceLinks },
						].map((group) => (
							<div key={group.label}>
								<p className="mb-2 font-mono text-xs tracking-[0.14em] text-marketing-fg-subtle uppercase">
									{group.label}
								</p>
								<ul className="flex flex-col gap-2">
									{group.links.map((link) => (
										<li key={link.title}>
											<Link
												href={link.href}
												className="text-sm text-marketing-fg"
											>
												{link.title}
											</Link>
										</li>
									))}
								</ul>
							</div>
						))}
						<Link href={offerHref} className="text-sm text-marketing-fg">
							{labels.offer}
						</Link>
						<Link
							href={switchHref(pathname, locale)}
							className="text-sm text-marketing-fg-muted"
						>
							{labels.switchLabel}
						</Link>
						{loaded && user ? (
							<Link
								href="/dashboard"
								className="marketing-btn marketing-btn-ghost"
							>
								{labels.workspace}
							</Link>
						) : (
							<Link href="/auth/sign-in" className="text-sm text-marketing-fg">
								{labels.logIn}
							</Link>
						)}
						<Link
							href={contactHref}
							className="marketing-btn marketing-btn-primary"
						>
							{pilotLabel}
						</Link>
					</div>
				</div>
			) : null}
		</header>
	);
}
