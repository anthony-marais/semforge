"use client";

import type { ReactNode } from "react";

import { DomainContextBar } from "@/components/semforge/domain-context-bar";
import { SidebarLayout } from "@/components/sidebar-layout";
import {
	Page,
	PageBody,
	PageBreadcrumb,
	PageHeader,
	PagePrimaryBar,
	PageTitle,
} from "@/components/ui/custom/page";
import { UserMenuItems } from "@/components/user/user-menu-items";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { domainTitle } from "@/lib/semforge/domain";

export function DashboardShell({
	title,
	kicker,
	sidebarOpen,
	sidebarWidth,
	showContext = true,
	hideTitle = false,
	children,
}: {
	title: string;
	kicker?: string;
	sidebarOpen?: boolean;
	sidebarWidth?: string;
	showContext?: boolean;
	hideTitle?: boolean;
	children: ReactNode;
}) {
	const domain = useActiveDomain();
	const homeLabel = domainTitle(domain, "fr");
	const isHome =
		title === homeLabel ||
		title === "Revenue" ||
		title === "Home" ||
		title === "Accueil";
	const pageTitle = isHome ? homeLabel : title;

	return (
		<SidebarLayout
			defaultOpen={sidebarOpen}
			defaultWidth={sidebarWidth}
			menuItems={<UserMenuItems />}
		>
			<Page>
				<PageHeader>
					<PagePrimaryBar>
						<PageBreadcrumb segments={[{ label: title }]} />
					</PagePrimaryBar>
				</PageHeader>
				<PageBody>
					<div className="p-4 pb-24 sm:px-6 sm:pt-6">
						<div className="w-full space-y-4">
							{showContext ? <DomainContextBar /> : null}
							{kicker ? <p className="kicker">{kicker}</p> : null}
							{hideTitle ? null : <PageTitle>{pageTitle}</PageTitle>}
							{children}
						</div>
					</div>
				</PageBody>
			</Page>
		</SidebarLayout>
	);
}
