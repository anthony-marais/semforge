import {
	BarChart3Icon,
	BookOpenIcon,
	BuildingIcon,
	BotIcon,
	CompassIcon,
	LayersIcon,
	MailIcon,
	PackageIcon,
	RadioTowerIcon,
	RepeatIcon,
	RocketIcon,
	RouteIcon,
	ShieldCheckIcon,
	SplitIcon,
	type LucideIcon,
} from "lucide-react";

import type { Localized } from "@/lib/marketing/i18n";

export type NavLink = {
	title: string;
	href: string;
	description: string;
	icon: LucideIcon;
};

export type NavCopy = {
	product: NavLink[];
	solutions: NavLink[];
	resources: NavLink[];
	company: NavLink[];
	contact: NavLink;
	offer: NavLink;
	labels: {
		product: string;
		solutions: string;
		offer: string;
		resources: string;
		company: string;
		workspace: string;
		logIn: string;
		pilot: string;
		pilotPack: string;
		pilotShort: string;
		home: string;
		openMenu: string;
		closeMenu: string;
		switchTo: string;
		switchLabel: string;
	};
};

export const NAV: Localized<NavCopy> = {
	en: {
		product: [
			{
				title: "The platform",
				href: "/#platform",
				description: "Sources, ontology, medallion, signed Ossie, then reads.",
				icon: LayersIcon,
			},
			{
				title: "How it works",
				href: "/#path",
				description:
					"Connect, propose, activate, build, sign — then a cited read.",
				icon: RouteIcon,
			},
			{
				title: "Proof pack",
				href: "/#product",
				description: "saas_revenue: signed MRR, recette, and a named owner.",
				icon: PackageIcon,
			},
			{
				title: "Channels",
				href: "/#channels",
				description: "Dashboard, PDF, Power BI, assistant — one signed figure.",
				icon: SplitIcon,
			},
			{
				title: "Power BI ready",
				href: "/concepts#power-bi",
				description: "PBIP compiled from the signed Ossie model.",
				icon: BarChart3Icon,
			},
			{
				title: "Security & placement",
				href: "/security",
				description:
					"Two planes, EU hosting, files stay where the contract says.",
				icon: ShieldCheckIcon,
			},
			{
				title: "AI assistant",
				href: "/#assistant",
				description:
					"Reads the signed Ossie catalogue. The code cites the figure.",
				icon: BotIcon,
			},
		],
		solutions: [
			{
				title: "SaaS teams",
				href: "/saas",
				description:
					"First commercial domain — signed MRR, ARR, paying accounts.",
				icon: RepeatIcon,
			},
			{
				title: "Design partners",
				href: "/design-partners",
				description: "Shape the pack with us. Setup on us.",
				icon: RocketIcon,
			},
		],
		resources: [
			{
				title: "Concepts",
				href: "/concepts",
				description: "Every concept Semforge puts in your hands.",
				icon: BookOpenIcon,
			},
			{
				title: "Where we are",
				href: "/#status",
				description: "What already runs, and what does not yet.",
				icon: RadioTowerIcon,
			},
		],
		company: [
			{
				title: "The project",
				href: "/about",
				description:
					"A horizontal platform, the proof pack, the limits, and what is not true yet.",
				icon: BuildingIcon,
			},
		],
		contact: {
			title: "Contact",
			href: "/contact",
			description:
				"A 30-minute call about your sources and the figure to sign.",
			icon: MailIcon,
		},
		offer: {
			title: "Offer",
			href: "/pricing",
			description:
				"Activated domain. SaaS pack first. Talk about your project.",
			icon: CompassIcon,
		},
		labels: {
			product: "Product",
			solutions: "Solutions",
			offer: "Offer",
			resources: "Resources",
			company: "Company",
			workspace: "Workspace",
			logIn: "Log in",
			pilot: "Talk about your project",
			pilotPack: "Talk about your MRR",
			pilotShort: "Talk to us",
			home: "home",
			openMenu: "Open menu",
			closeMenu: "Close menu",
			switchTo: "FR",
			switchLabel: "Lire en français",
		},
	},
	fr: {
		product: [
			{
				title: "La plateforme",
				href: "/#platform",
				description:
					"Sources, ontologie, médaillon, Ossie signé, puis lectures.",
				icon: LayersIcon,
			},
			{
				title: "Comment ça marche",
				href: "/#path",
				description:
					"Brancher, proposer, activer, construire, signer — puis une lecture citée.",
				icon: RouteIcon,
			},
			{
				title: "Pack de preuve",
				href: "/#product",
				description:
					"saas_revenue : MRR signé, recette, et un responsable nommé.",
				icon: PackageIcon,
			},
			{
				title: "Canaux",
				href: "/#channels",
				description:
					"Tableau de bord, PDF, Power BI, assistant — un chiffre signé.",
				icon: SplitIcon,
			},
			{
				title: "Prêt pour Power BI",
				href: "/concepts#power-bi",
				description: "PBIP compilé depuis le modèle Ossie signé.",
				icon: BarChart3Icon,
			},
			{
				title: "Sécurité et placement",
				href: "/security",
				description:
					"Deux plans, hébergement UE, les fichiers restent où le contrat le dit.",
				icon: ShieldCheckIcon,
			},
			{
				title: "Assistant IA",
				href: "/#assistant",
				description: "Lit le catalogue Ossie signé. Le code cite le chiffre.",
				icon: BotIcon,
			},
		],
		solutions: [
			{
				title: "Éditeurs SaaS",
				href: "/saas",
				description:
					"Premier domaine commercial — MRR, ARR et comptes payants signés.",
				icon: RepeatIcon,
			},
			{
				title: "Partenaires de conception",
				href: "/design-partners",
				description: "Construisez le pack avec nous. Mise en route offerte.",
				icon: RocketIcon,
			},
		],
		resources: [
			{
				title: "Concepts",
				href: "/concepts",
				description: "Tous les concepts que Semforge met entre vos mains.",
				icon: BookOpenIcon,
			},
			{
				title: "Où on en est",
				href: "/#status",
				description: "Ce qui tourne déjà, et ce qui ne tourne pas encore.",
				icon: RadioTowerIcon,
			},
		],
		company: [
			{
				title: "Le projet",
				href: "/about",
				description:
					"Une plateforme horizontale, le pack de preuve, les limites, et ce qui n’existe pas encore.",
				icon: BuildingIcon,
			},
		],
		contact: {
			title: "Contact",
			href: "/contact",
			description:
				"Un appel de 30 minutes autour de vos sources et du chiffre à signer.",
			icon: MailIcon,
		},
		offer: {
			title: "Offre",
			href: "/pricing",
			description: "Domaine activé. Pack SaaS d’abord. Parler de votre projet.",
			icon: CompassIcon,
		},
		labels: {
			product: "Produit",
			solutions: "Solutions",
			offer: "Offre",
			resources: "Ressources",
			company: "À propos",
			workspace: "Espace de travail",
			logIn: "Se connecter",
			pilot: "Parler de votre projet",
			pilotPack: "Parler de votre MRR",
			pilotShort: "Nous parler",
			home: "accueil",
			openMenu: "Ouvrir le menu",
			closeMenu: "Fermer le menu",
			switchTo: "EN",
			switchLabel: "Read in English",
		},
	},
};
