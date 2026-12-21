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
				description:
					"Sources, proposed pack, Bronze, build, signed Gold, then reads.",
				icon: LayersIcon,
			},
			{
				title: "How it works",
				href: "/#path",
				description:
					"Setup in five steps — sources, pack, bind, check, sign — then a read.",
				icon: RouteIcon,
			},
			{
				title: "SaaS revenue pack",
				href: "/#product",
				description: "Model, metrics, and a signed report — with an owner.",
				icon: PackageIcon,
			},
			{
				title: "Channels",
				href: "/#channels",
				description: "Dashboard, PDF, Power BI, assistant — one figure.",
				icon: SplitIcon,
			},
			{
				title: "Power BI ready",
				href: "/concepts#power-bi",
				description: "Reports generated from the signed definition.",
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
				description: "Answers from signed metrics only — and says who signed.",
				icon: BotIcon,
			},
		],
		solutions: [
			{
				title: "SaaS teams",
				href: "/saas",
				description: "SaaS revenue pack — one signed MRR, from €490 / month.",
				icon: RepeatIcon,
			},
			{
				title: "Design partners",
				href: "/design-partners",
				description: "Shape the pack with us. Setup on us, price locked.",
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
					"A data platform, the SaaS pack today, the limits, and what is not true yet.",
				icon: BuildingIcon,
			},
		],
		contact: {
			title: "Contact",
			href: "/contact",
			description: "A 30-minute call about one number.",
			icon: MailIcon,
		},
		offer: {
			title: "Offer",
			href: "/pricing",
			description: "SaaS pack from €490 / month. No free trial.",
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
					"Sources, pack proposé, Bronze, construction, Gold signé, puis lectures.",
				icon: LayersIcon,
			},
			{
				title: "Comment ça marche",
				href: "/#path",
				description:
					"Setup en cinq étapes — sources, pack, bind, check, sign — puis lecture.",
				icon: RouteIcon,
			},
			{
				title: "Pack revenus SaaS",
				href: "/#product",
				description:
					"Modèle, métriques et rapport signé — avec un responsable nommé.",
				icon: PackageIcon,
			},
			{
				title: "Canaux",
				href: "/#channels",
				description:
					"Tableau de bord, PDF, Power BI, assistant — un seul chiffre.",
				icon: SplitIcon,
			},
			{
				title: "Prêt pour Power BI",
				href: "/concepts#power-bi",
				description: "Des rapports générés à partir de la définition signée.",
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
				description:
					"Répond uniquement depuis les métriques signées — et dit qui les a signées.",
				icon: BotIcon,
			},
		],
		solutions: [
			{
				title: "Éditeurs SaaS",
				href: "/saas",
				description: "Pack revenus SaaS — un seul MRR signé, dès 490 € / mois.",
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
					"Une plateforme data, le pack SaaS aujourd’hui, les limites, et ce qui n’existe pas encore.",
				icon: BuildingIcon,
			},
		],
		contact: {
			title: "Contact",
			href: "/contact",
			description: "Un appel de 30 minutes autour d’un chiffre.",
			icon: MailIcon,
		},
		offer: {
			title: "Offre",
			href: "/pricing",
			description: "Pack SaaS dès 490 € / mois. Sans essai gratuit.",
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
