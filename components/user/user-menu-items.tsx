"use client";

import {
	BotIcon,
	Building2Icon,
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
	SidebarSeparator,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { usePathname, useSearchParams } from "@/hooks/use-app-navigation";
import { hrefWithDomain } from "@/lib/semforge/domain";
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
	items: MenuItem[];
};

export function UserMenuItems(): React.JSX.Element {
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const domain = useActiveDomain();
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
					if (itemTab === "general" && !currentTab) return true;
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

	const menuGroups: MenuGroup[] = [
		{
			label: "Lire",
			items: [
				{
					label: "Accueil",
					href: "/dashboard",
					icon: GaugeIcon,
					exactMatch: true,
				},
				{
					label: "Rapports",
					href: "/dashboard/reports",
					icon: FileTextIcon,
				},
				{
					label: "Assistant",
					href: "/dashboard/assistant",
					icon: BotIcon,
				},
			],
		},
		...(canIntegrate
			? [
					{
						label: "Publier",
						items: [
							{
								label: "Parcours",
								href: "/dashboard/setup",
								icon: WrenchIcon,
							},
							{
								label: "Atelier",
								href: "/dashboard/build",
								icon: WorkflowIcon,
							},
							{
								label: "Activité",
								href: "/dashboard/activity",
								icon: RadioIcon,
							},
						],
					},
				]
			: []),
		{
			label: "Régler",
			items: [
				{
					label: "Compte",
					href: "/dashboard/settings",
					icon: SettingsIcon,
				},
				{
					label: "Organisation",
					href: "/dashboard/organization/settings?tab=general",
					icon: Building2Icon,
				},
			],
		},
	];

	const renderMenuItem = (item: MenuItem, index: number) => {
		const isActive = getIsActive(item);
		return (
			<SidebarMenuItem key={index}>
				<SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
					<Link
						href={
							item.href.startsWith("/dashboard/settings") ||
							item.href.startsWith("/dashboard/organization")
								? item.href
								: hrefWithDomain(item.href, domain)
						}
					>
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
					<React.Fragment key={group.label}>
						{groupIndex > 0 ? <SidebarSeparator /> : null}
						<SidebarGroup>
							<SidebarGroupLabel>{group.label}</SidebarGroupLabel>
							<SidebarMenu suppressHydrationWarning>
								{group.items.map(renderMenuItem)}
							</SidebarMenu>
						</SidebarGroup>
					</React.Fragment>
				))}
			</div>
		</ScrollArea>
	);
}
