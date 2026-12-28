"use client";

import NiceModal, { type NiceModalHocProps } from "@ebay/nice-modal-react";
import {
	BotIcon,
	Building2Icon,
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
import { useActiveDomain } from "@/hooks/use-active-domain";
import { useRouter } from "@/hooks/use-app-navigation";
import { useEnhancedModal } from "@/hooks/use-enhanced-modal";
import { hrefWithDomain } from "@/lib/semforge/domain";
import { trpc } from "@/trpc/client";

type NavItem = {
	title: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
};

export type CommandMenuProps = NiceModalHocProps;

export const CommandMenu = NiceModal.create<CommandMenuProps>(() => {
	const modal = useEnhancedModal();
	const router = useRouter();
	const domain = useActiveDomain();
	const context = trpc.semforge.context.useQuery(undefined, { retry: false });
	const canIntegrate = Boolean(context.data?.canIntegrate);

	const readItems: NavItem[] = [
		{
			title: "Accueil",
			href: hrefWithDomain("/dashboard", domain),
			icon: GaugeIcon,
		},
		{
			title: "Rapports",
			href: hrefWithDomain("/dashboard/reports", domain),
			icon: FileTextIcon,
		},
		{
			title: "Assistant",
			href: hrefWithDomain("/dashboard/assistant", domain),
			icon: BotIcon,
		},
	];
	const publishItems: NavItem[] = [
		{
			title: "Parcours",
			href: hrefWithDomain("/dashboard/setup", domain),
			icon: WrenchIcon,
		},
		{
			title: "Atelier",
			href: hrefWithDomain("/dashboard/build", domain),
			icon: WorkflowIcon,
		},
		{
			title: "Activité",
			href: hrefWithDomain("/dashboard/activity", domain),
			icon: RadioIcon,
		},
	];
	const settingsItems: NavItem[] = [
		{
			title: "Compte",
			href: "/dashboard/settings",
			icon: SettingsIcon,
		},
		{
			title: "Organisation",
			href: "/dashboard/organization/settings?tab=general",
			icon: Building2Icon,
		},
		{
			title: "Membres",
			href: "/dashboard/organization/settings?tab=members",
			icon: UsersIcon,
		},
	];

	const navigationGroups = [
		{ heading: "Lire", items: readItems },
		...(canIntegrate ? [{ heading: "Publier", items: publishItems }] : []),
		{ heading: "Régler", items: settingsItems },
	];

	return (
		<CommandDialog
			open={modal.visible}
			onOpenChange={modal.handleOpenChange}
			onOpenChangeComplete={modal.handleOpenChangeComplete}
			className="max-w-lg"
		>
			<CommandInput placeholder="Rechercher une commande..." />
			<CommandList>
				<CommandEmpty>Aucun résultat.</CommandEmpty>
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
