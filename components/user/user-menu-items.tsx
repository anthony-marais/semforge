"use client";

import {
	BotIcon,
	FileTextIcon,
	GaugeIcon,
	RadioIcon,
	SettingsIcon,
	WorkflowIcon,
	WrenchIcon,
} from "lucide-react";
import * as React from "react";

import Link from "@/components/routing/link";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { usePathname, useSearchParams } from "@/hooks/use-app-navigation";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

type MenuItem = {
	label: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
	exactMatch?: boolean;
};

type MenuGroup = {
	label: string;
	items?: MenuItem[];
};

export function UserMenuItems(): React.JSX.Element {
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const context = trpc.semforge.context.useQuery(undefined, { retry: false });
	const canIntegrate = Boolean(context.data?.canIntegrate);

	const getIsActive = React.useCallback(
		(item: MenuItem): boolean => {
			if (item.exactMatch) {
				return pathname === item.href;
			}
			if (item.href.includes("?")) {
				const [itemPath, itemQuery] = item.href.split("?");
				const itemParams = new URLSearchParams(itemQuery);
				const itemTab = itemParams.get("tab");
				const currentTab = searchParams.get("tab");

				if (pathname === itemPath) {
					if (currentTab === itemTab) return true;
					if (itemTab === "profile" && !currentTab) return true;
				}
				return false;
			}
			return pathname.startsWith(item.href);
		},
		[pathname, searchParams],
	);

	if (context.isPending) {
		return (
			<ScrollArea className="h-full" verticalScrollBar>
				<div className="flex min-h-full flex-col gap-2 p-3">
					<Skeleton className="h-4 w-24" />
					<Skeleton className="h-8 w-full" />
					<Skeleton className="h-8 w-full" />
					<Skeleton className="h-8 w-full" />
					<Skeleton className="h-8 w-full" />
					<Skeleton className="h-8 w-full" />
				</div>
			</ScrollArea>
		);
	}

	const applicationItems: MenuItem[] = [
		{
			label: "Revenue",
			href: "/dashboard",
			icon: GaugeIcon,
			exactMatch: true,
		},
		...(canIntegrate
			? [
					{
						label: "Setup",
						href: "/dashboard/setup",
						icon: WrenchIcon,
					},
					{
						label: "Build",
						href: "/dashboard/build",
						icon: WorkflowIcon,
					},
					{
						label: "Activity",
						href: "/dashboard/activity",
						icon: RadioIcon,
					},
				]
			: []),
		{
			label: "Reports",
			href: "/dashboard/reports",
			icon: FileTextIcon,
		},
		{
			label: "Assistant",
			href: "/dashboard/assistant",
			icon: BotIcon,
		},
	];

	const menuGroups: MenuGroup[] = [
		{
			label: "Application",
			items: applicationItems,
		},
		{
			label: "Settings",
			items: [
				{
					label: "Settings",
					href: "/dashboard/settings",
					icon: SettingsIcon,
				},
				{
					label: "Organization",
					href: "/dashboard/organization/settings?tab=general",
					icon: SettingsIcon,
				},
			],
		},
	];

	const renderMenuItem = (item: MenuItem, index: number) => {
		const isActive = getIsActive(item);
		return (
			<SidebarMenuItem key={index}>
				<SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
					<Link href={item.href}>
						<item.icon
							className={cn(
								"size-4 shrink-0",
								isActive ? "text-[var(--signal)]" : "text-muted-foreground",
							)}
						/>
						<span
							className={cn(
								isActive
									? "dark:text-foreground"
									: "dark:text-muted-foreground",
							)}
						>
							{item.label}
						</span>
					</Link>
				</SidebarMenuButton>
			</SidebarMenuItem>
		);
	};

	return (
		<ScrollArea className="h-full" verticalScrollBar>
			<div className="flex min-h-full flex-col">
				{menuGroups.map((group, groupIndex) => (
					<SidebarGroup key={groupIndex}>
						<SidebarGroupLabel>{group.label}</SidebarGroupLabel>
						<SidebarMenu suppressHydrationWarning>
							{group.items?.map(renderMenuItem)}
						</SidebarMenu>
					</SidebarGroup>
				))}
			</div>
		</ScrollArea>
	);
}
