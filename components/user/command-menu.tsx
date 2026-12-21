"use client";

import NiceModal, { type NiceModalHocProps } from "@ebay/nice-modal-react";
import {
	BotIcon,
	FileTextIcon,
	GaugeIcon,
	RadioIcon,
	SettingsIcon,
	UsersIcon,
	WorkflowIcon,
	WrenchIcon,
} from "lucide-react";
import type * as React from "react";

import {
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { useRouter } from "@/hooks/use-app-navigation";
import { useEnhancedModal } from "@/hooks/use-enhanced-modal";
import { trpc } from "@/trpc/client";

type NavItem = {
	title: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
};

const accountNavItems: NavItem[] = [
	{
		title: "Revenue",
		href: "/dashboard",
		icon: GaugeIcon,
	},
	{
		title: "Reports",
		href: "/dashboard/reports",
		icon: FileTextIcon,
	},
	{
		title: "Assistant",
		href: "/dashboard/assistant",
		icon: BotIcon,
	},
	{
		title: "Settings",
		href: "/dashboard/settings",
		icon: SettingsIcon,
	},
	{
		title: "Profile",
		href: "/dashboard/settings?tab=profile",
		icon: SettingsIcon,
	},
	{
		title: "Security",
		href: "/dashboard/settings?tab=security",
		icon: SettingsIcon,
	},
	{
		title: "Sessions",
		href: "/dashboard/settings?tab=sessions",
		icon: SettingsIcon,
	},
];

const integratorNavItems: NavItem[] = [
	{
		title: "Setup",
		href: "/dashboard/setup",
		icon: WrenchIcon,
	},
	{
		title: "Build",
		href: "/dashboard/build",
		icon: WorkflowIcon,
	},
	{
		title: "Activity",
		href: "/dashboard/activity",
		icon: RadioIcon,
	},
];

const organizationNavItems: NavItem[] = [
	{
		title: "Organization",
		href: "/dashboard/organization/settings?tab=general",
		icon: SettingsIcon,
	},
	{
		title: "Members",
		href: "/dashboard/organization/settings?tab=members",
		icon: UsersIcon,
	},
];

export type CommandMenuProps = NiceModalHocProps;

export const CommandMenu = NiceModal.create<CommandMenuProps>(() => {
	const modal = useEnhancedModal();
	const router = useRouter();
	const context = trpc.semforge.context.useQuery(undefined, { retry: false });
	const canIntegrate = Boolean(context.data?.canIntegrate);

	const navigationGroups = [
		{
			heading: "Application",
			items: canIntegrate
				? [
						...accountNavItems.slice(0, 3),
						...integratorNavItems,
						...accountNavItems.slice(3),
					]
				: accountNavItems,
		},
		{
			heading: "Organization",
			items: organizationNavItems,
		},
	];

	return (
		<CommandDialog
			open={modal.visible}
			onOpenChange={modal.handleOpenChange}
			onOpenChangeComplete={modal.handleOpenChangeComplete}
			className="max-w-lg"
		>
			<CommandInput placeholder="Type a command or search..." />
			<CommandList>
				<CommandEmpty>No results found.</CommandEmpty>
				{navigationGroups.map((group) => (
					<CommandGroup key={group.heading} heading={group.heading}>
						{group.items.map((item) => (
							<CommandItem
								key={item.href}
								onSelect={() => {
									modal.dismissForNavigation();
									void router.push(item.href);
								}}
							>
								<item.icon className="mr-2 size-4 shrink-0 text-muted-foreground" />
								<span>{item.title}</span>
							</CommandItem>
						))}
					</CommandGroup>
				))}
			</CommandList>
		</CommandDialog>
	);
});
