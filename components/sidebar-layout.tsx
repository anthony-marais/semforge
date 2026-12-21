"use client";

import type * as React from "react";

import { Logo } from "@/components/logo";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { OrganizationSwitcher } from "@/components/organization/organization-switcher";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarInset,
	SidebarProvider,
	SidebarRail,
	useSidebar,
} from "@/components/ui/sidebar";
import { UserDropDownMenu } from "@/components/user/user-dropdown-menu";

export type SidebarLayoutProps = React.PropsWithChildren<{
	menuItems: React.ReactNode;
	defaultOpen?: boolean;
	defaultWidth?: string;
}>;

/**
 * Sidebar layout component.
 * The active organization is now obtained from Better Auth's session via useActiveOrganization hook,
 * so it no longer needs to be passed as a prop.
 */
function SidebarBrand(): React.JSX.Element {
	const { state, isMobile } = useSidebar();
	const isCollapsed = state === "collapsed" && !isMobile;

	return (
		<Logo
			withLabel={!isCollapsed}
			className="px-1 group-data-[collapsible=icon]:justify-center"
		/>
	);
}

export function SidebarLayout({
	menuItems,
	defaultOpen,
	defaultWidth,
	children,
}: SidebarLayoutProps): React.JSX.Element {
	return (
		<div className="flex h-screen w-screen flex-col overflow-hidden">
			<SidebarProvider defaultOpen={defaultOpen} defaultWidth={defaultWidth}>
				<Sidebar collapsible="icon">
					<SidebarHeader className="justify-center gap-3 py-3">
						<SidebarBrand />
						<div className="flex w-full min-w-0 items-center justify-between gap-2">
							<div className="min-w-0 flex-1">
								<OrganizationSwitcher />
							</div>
							<NotificationCenter
								className="size-9 shrink-0 group-data-[collapsible=icon]:hidden"
								placement="sidebar"
							/>
						</div>
					</SidebarHeader>
					<SidebarContent className="flex flex-col overflow-hidden">
						<div className="flex-1 overflow-hidden">{menuItems}</div>
					</SidebarContent>
					<SidebarFooter>
						<UserDropDownMenu />
					</SidebarFooter>
					<SidebarRail />
				</Sidebar>
				<SidebarInset id="skip" className="size-full overflow-hidden">
					{children}
				</SidebarInset>
			</SidebarProvider>
		</div>
	);
}
