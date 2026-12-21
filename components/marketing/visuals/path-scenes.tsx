import { WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	sources: string;
	secrets: string;
	pack: string;
	packBody: string;
	score: string;
	activate: string;
	bind: string;
	bindings: ReadonlyArray<readonly [string, string]>;
	check: string;
	pairs: ReadonlyArray<readonly [string, string]>;
	sign: string;
	hash: string;
	twoFactor: string;
	read: string;
	channels: readonly string[];
	same: string;
}> = {
	en: {
		sources: "Sources · data plane",
		secrets: "Secrets stay here. The SaaS never stores a customer row.",
		pack: "Pack · saas_revenue",
		packBody:
			"Proposed from the connected streams. Bindings scored. Recette live stays 1.0.0. 1.1.0 opens as a draft.",
		score: "Score ≥ 0.8 · candidate",
		activate: "A person activates. Nothing is published yet.",
		bind: "Bind · streams and parameters",
		bindings: [
			["subscription_month", "Stripe · subscription_month"],
			["account", "Postgres · accounts"],
			["plan", "Postgres · plans"],
			["Annual", "Yearly price / 12"],
		],
		check: "Check · draft vs live",
		pairs: [
			["acct_1842 ↔ cus_91", "same"],
			["acct_1901 ↔ cus_44", "narrower"],
			["acct_2033 ↔ —", "unresolved"],
		],
		sign: "Sign · definition hash",
		hash: "content_hash · pack + bindings + parameters",
		twoFactor: "Owner or admin, 2FA. Signing publishes the draft.",
		read: "Signed read",
		channels: ["Dashboard", "PDF", "Power BI", "Assistant"],
		same: "Same figure. None of them recalculates it.",
	},
	fr: {
		sources: "Sources · data plane",
		secrets:
			"Les secrets restent ici. Le SaaS ne stocke jamais une ligne client.",
		pack: "Pack · saas_revenue",
		packBody:
			"Proposé depuis les streams branchés. Liaisons scorées. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon.",
		score: "Score ≥ 0,8 · candidat",
		activate: "Une personne active. Rien n’est encore publié.",
		bind: "Bind · streams et paramètres",
		bindings: [
			["subscription_month", "Stripe · subscription_month"],
			["account", "Postgres · accounts"],
			["plan", "Postgres · plans"],
			["Annuel", "Prix annuel / 12"],
		],
		check: "Check · brouillon vs live",
		pairs: [
			["acct_1842 ↔ cus_91", "same"],
			["acct_1901 ↔ cus_44", "narrower"],
			["acct_2033 ↔ —", "unresolved"],
		],
		sign: "Sign · hash de définition",
		hash: "content_hash · pack + liaisons + paramètres",
		twoFactor: "Owner ou admin, 2FA. Signer publie le brouillon.",
		read: "Lecture signée",
		channels: ["Tableau de bord", "PDF", "Power BI", "Assistant"],
		same: "Même chiffre. Aucun canal ne le recalcule.",
	},
};

export function PathScene({
	scene,
	locale = "en",
}: {
	scene: number;
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];

	if (scene === 0) {
		return (
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.sources} />
				<div className="grid gap-px bg-marketing-border sm:grid-cols-2 lg:grid-cols-4">
					{["Postgres", "Stripe", "HubSpot", "CSV"].map((name) => (
						<div key={name} className="bg-marketing-bg p-5">
							<p className="font-mono text-xs text-marketing-signal">{name}</p>
							<p className="mt-3 text-sm text-marketing-fg-muted">
								{locale === "fr" ? "Connecté" : "Connected"}
							</p>
						</div>
					))}
				</div>
				<p className="border-t border-marketing-border px-5 py-4 text-sm text-marketing-fg-muted">
					{copy.secrets}
				</p>
			</div>
		);
	}

	if (scene === 1) {
		return (
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.pack} />
				<div className="p-5">
					<p className="font-mono text-xs text-marketing-signal">
						{copy.score}
					</p>
					<p className="mt-4 text-sm leading-6 text-marketing-fg-muted">
						{copy.packBody}
					</p>
					<p className="mt-4 text-sm text-marketing-fg">{copy.activate}</p>
				</div>
			</div>
		);
	}

	if (scene === 2) {
		return (
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.bind} />
				<ul className="divide-y divide-marketing-border">
					{copy.bindings.map(([label, value]) => (
						<li
							key={label}
							className="flex items-baseline justify-between gap-4 px-5 py-3"
						>
							<span className="font-mono text-xs text-marketing-fg-subtle uppercase">
								{label}
							</span>
							<span className="text-sm text-marketing-fg">{value}</span>
						</li>
					))}
				</ul>
			</div>
		);
	}

	if (scene === 3) {
		return (
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.check} />
				<ul className="divide-y divide-marketing-border">
					{copy.pairs.map(([pair, status]) => (
						<li
							key={pair}
							className="flex items-baseline justify-between gap-4 px-5 py-3"
						>
							<span className="font-mono text-xs text-marketing-fg">
								{pair}
							</span>
							<span className="text-sm text-marketing-fg-muted">{status}</span>
						</li>
					))}
				</ul>
			</div>
		);
	}

	if (scene === 4) {
		return (
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.sign} />
				<div className="p-5">
					<p className="font-mono text-xs text-marketing-fg-subtle uppercase">
						{copy.hash}
					</p>
					<p className="mt-4 text-sm leading-6 text-marketing-fg-muted">
						{copy.twoFactor}
					</p>
				</div>
			</div>
		);
	}

	return (
		<div className="bg-marketing-bg">
			<WindowChrome title={copy.read} />
			<div className="p-5">
				<p className="font-mono text-xs text-marketing-fg-subtle uppercase">
					{RECETTE.citation} · {locale === "fr" ? "mars 2025" : "March 2025"}
				</p>
				<p className="metric-figure mt-2 font-display text-4xl text-marketing-fg">
					{RECETTE.signedMrr}
				</p>
				<ul className="mt-5 grid grid-cols-2 gap-2">
					{copy.channels.map((channel) => (
						<li
							key={channel}
							className="border border-marketing-border px-3 py-2 text-sm text-marketing-fg"
						>
							{channel}
							<span className="metric-figure mt-1 block text-xs text-marketing-fg-muted">
								{RECETTE.signedMrr}
							</span>
						</li>
					))}
				</ul>
				<p className="mt-4 text-sm text-marketing-fg-muted">{copy.same}</p>
			</div>
		</div>
	);
}
