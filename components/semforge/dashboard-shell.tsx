"use client";

import type { ReactNode } from "react";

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

export function DashboardShell({
	title,
	kicker,
	sidebarOpen,
	sidebarWidth,
	children,
}: {
	title: string;
	kicker?: string;
	sidebarOpen?: boolean;
	sidebarWidth?: string;
	children: ReactNode;
}) {
	return (
		<SidebarLayout
			defaultOpen={sidebarOpen}
			defaultWidth={sidebarWidth}
			menuItems={<UserMenuItems />}
		>
			<Page>
				<PageHeader>
					<PagePrimaryBar>
						<PageBreadcrumb
							segments={
								title === "Revenue"
									? [{ label: "Revenue" }]
									: [{ label: "Revenue", href: "/dashboard" }, { label: title }]
							}
						/>
					</PagePrimaryBar>
				</PageHeader>
				<PageBody>
					<div className="p-4 pb-24 sm:px-6 sm:pt-6">
						<div className="w-full space-y-4">
							{kicker ? <p className="kicker">{kicker}</p> : null}
							<PageTitle>{title}</PageTitle>
							{children}
						</div>
					</div>
				</PageBody>
			</Page>
		</SidebarLayout>
	);
}
