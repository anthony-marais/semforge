import { WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	sources: string;
	secrets: string;
	ops: string;
	ontology: string;
	claimsTitle: string;
	packsTitle: string;
	activate: string;
	bind: string;
	bindings: ReadonlyArray<readonly [string, string]>;
	params: string;
	check: string;
	draft: string;
	live: string;
	layers: readonly string[];
	divergences: ReadonlyArray<readonly [string, string]>;
	block: string;
	sign: string;
	hash: string;
	blast: readonly string[];
	twoFactor: string;
	read: string;
	channels: readonly string[];
	same: string;
	rag: string;
	catalog: ReadonlyArray<readonly [string, string, string]>;
	claims: ReadonlyArray<readonly [string, string, string]>;
}> = {
	en: {
		sources: "Sources · data plane",
		secrets: "Secrets stay here. The SaaS never stores a customer row.",
		ops: "catalog · test · discover · extract",
		ontology: "Ontology · proposed packs",
		claimsTitle: "Claims",
		packsTitle: "Candidate packs",
		activate: "A person activates. Nothing is published yet.",
		bind: "Bind · streams and parameters",
		bindings: [
			["subscription_month", "Stripe · subscription_month"],
			["account", "Postgres · accounts"],
			["plan", "Postgres · plans"],
			["Annual", "Yearly price / 12"],
		],
		params: "Recette live stays saas_revenue 1.0.0. 1.1.0 opens as a draft.",
		check: "Workshop · draft vs live",
		draft: "Draft",
		live: "Live · signed",
		layers: ["Bronze", "Silver", "Gold"],
		divergences: [
			["Accounts without Stripe", "19"],
			["Trials", "70"],
			["Pauses", "6"],
			["Annual plans", "69"],
		],
		block: "A failed quality check blocks publication.",
		sign: "Sign · definition hash",
		hash: "content_hash · pack + bindings + parameters + Ossie",
		blast: ["mrr", "arr", "paying_accounts", "board report"],
		twoFactor: "Owner or admin, 2FA. Signing publishes the draft.",
		read: "Signed read",
		channels: ["Dashboard", "PDF", "Power BI", "Assistant"],
		same: "Same figure. Every channel cites the signed version.",
		rag: "RAG cites documents. A document never produces an amount.",
		catalog: [
			["Postgres", "Database", "Connected"],
			["MySQL", "Database", "Connected"],
			["Stripe", "SaaS", "Connected"],
			["HubSpot", "SaaS", "Connected"],
			["CSV", "File", "Connected"],
			["Documents", "RAG", "Connected"],
		],
		claims: [
			["stream", "subscription_month", "verified"],
			["key", "account ↔ customer", "verified"],
			["binding", "plan", "verified"],
			["stream", "ops events", "draft"],
		],
	},
	fr: {
		sources: "Sources · data plane",
		secrets:
			"Les secrets restent ici. Le SaaS ne stocke jamais une ligne client.",
		ops: "catalogue · test · discover · extract",
		ontology: "Ontologie · packs proposés",
		claimsTitle: "Claims",
		packsTitle: "Packs candidats",
		activate: "Une personne active. Rien n’est encore publié.",
		bind: "Bind · streams et paramètres",
		bindings: [
			["subscription_month", "Stripe · subscription_month"],
			["account", "Postgres · accounts"],
			["plan", "Postgres · plans"],
			["Annuel", "Prix annuel / 12"],
		],
		params:
			"La recette live reste saas_revenue 1.0.0. Le 1.1.0 s’ouvre en brouillon.",
		check: "Atelier · brouillon vs live",
		draft: "Brouillon",
		live: "Live · signé",
		layers: ["Bronze", "Silver", "Gold"],
		divergences: [
			["Comptes sans Stripe", "19"],
			["Essais", "70"],
			["Pauses", "6"],
			["Plans annuels", "69"],
		],
		block: "Un contrôle qualité en échec bloque la publication.",
		sign: "Sign · hash de définition",
		hash: "content_hash · pack + liaisons + paramètres + Ossie",
		blast: ["mrr", "arr", "paying_accounts", "reporting board"],
		twoFactor: "Owner ou admin, 2FA. Signer publie le brouillon.",
		read: "Lecture signée",
		channels: ["Tableau de bord", "PDF", "Power BI", "Assistant"],
		same: "Même chiffre. Chaque canal cite la version signée.",
		rag: "Le RAG cite des documents. Un document ne produit aucun montant.",
		catalog: [
			["Postgres", "Base", "Connecté"],
			["MySQL", "Base", "Connecté"],
			["Stripe", "SaaS", "Connecté"],
			["HubSpot", "SaaS", "Connecté"],
			["CSV", "Fichier", "Connecté"],
			["Documents", "RAG", "Connecté"],
		],
		claims: [
			["stream", "subscription_month", "vérifié"],
			["clé", "compte ↔ client", "vérifié"],
			["liaison", "plan", "vérifié"],
			["stream", "événements ops", "brouillon"],
		],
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
				<p className="border-b border-marketing-border px-5 py-3 font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
					{copy.ops}
				</p>
				<ul className="divide-y divide-marketing-border">
					{copy.catalog.map(([name, family, status]) => (
						<li
							key={name}
							className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-4 px-5 py-3"
						>
							<span className="font-mono text-sm text-marketing-fg">
								{name}
							</span>
							<span className="text-sm text-marketing-fg-muted">{family}</span>
							<span className="text-sm text-marketing-signal">{status}</span>
						</li>
					))}
				</ul>
				<p className="border-t border-marketing-border px-5 py-4 text-sm text-marketing-fg-muted">
					{copy.secrets}
				</p>
			</div>
		);
	}

	if (scene === 1) {
		return (
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.ontology} />
				<div className="grid lg:grid-cols-2">
					<div className="border-b border-marketing-border lg:border-r lg:border-b-0">
						<p className="border-b border-marketing-border px-5 py-3 font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.claimsTitle}
						</p>
						<ul className="divide-y divide-marketing-border">
							{copy.claims.map(([kind, subject, status]) => (
								<li
									key={`${kind}-${subject}`}
									className="flex items-baseline justify-between gap-3 px-5 py-3"
								>
									<span>
										<span className="font-mono text-[11px] text-marketing-fg-subtle uppercase">
											{kind}
										</span>
										<span className="mt-1 block font-mono text-sm text-marketing-fg">
											{subject}
										</span>
									</span>
									<span className="text-sm text-marketing-fg-muted">
										{status}
									</span>
								</li>
							))}
						</ul>
					</div>
					<div>
						<p className="border-b border-marketing-border px-5 py-3 font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.packsTitle}
						</p>
						<ul className="space-y-2 p-5">
							<li className="border border-marketing-border px-3 py-3">
								<p className="font-mono text-sm text-marketing-signal">
									saas_revenue 1.0.0
								</p>
								<p className="mt-1 text-sm text-marketing-fg-muted">
									{locale === "fr" ? "Pack de preuve" : "Proof pack"}
								</p>
							</li>
							<li className="border border-marketing-border px-3 py-3">
								<p className="font-mono text-sm text-marketing-fg">
									ops_health 1.0.0
								</p>
								<p className="mt-1 text-sm text-marketing-fg-muted">
									{locale === "fr"
										? "Second pack publié"
										: "Second published pack"}
								</p>
							</li>
						</ul>
						<p className="px-5 pb-5 text-sm text-marketing-fg">
							{copy.activate}
						</p>
					</div>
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
				<p className="border-t border-marketing-border px-5 py-4 text-sm text-marketing-fg-muted">
					{copy.params}
				</p>
			</div>
		);
	}

	if (scene === 3) {
		return (
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.check} />
				<div className="grid gap-px bg-marketing-border sm:grid-cols-2">
					<div className="bg-marketing-bg p-5">
						<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.draft}
						</p>
						<ol className="mt-4 flex items-center gap-1">
							{copy.layers.map((layer, index) => (
								<li
									key={layer}
									className="flex min-w-0 flex-1 items-center gap-1"
								>
									<span className="w-full border border-marketing-border px-1.5 py-2 text-center font-mono text-[11px] text-marketing-fg">
										{layer}
									</span>
									{index < copy.layers.length - 1 ? (
										<span aria-hidden className="text-marketing-fg-subtle">
											→
										</span>
									) : null}
								</li>
							))}
						</ol>
					</div>
					<div className="bg-marketing-bg p-5">
						<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-signal uppercase">
							{copy.live}
						</p>
						<p className="metric-figure mt-4 font-display text-2xl text-marketing-fg">
							{RECETTE.signedMrr}
						</p>
						<p className="mt-2 font-mono text-xs text-marketing-signal">
							{RECETTE.citation}
						</p>
					</div>
				</div>
				<ul className="divide-y divide-marketing-border border-t border-marketing-border">
					{copy.divergences.map(([label, value]) => (
						<li
							key={label}
							className="flex items-baseline justify-between gap-4 px-5 py-3"
						>
							<span className="text-sm text-marketing-fg-muted">{label}</span>
							<span className="metric-figure text-sm text-marketing-fg">
								{value}
							</span>
						</li>
					))}
				</ul>
				<p className="border-t border-marketing-border px-5 py-4 text-sm text-marketing-fg-muted">
					{copy.block}
				</p>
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
					<ul className="mt-4 flex flex-wrap gap-2">
						{copy.blast.map((item) => (
							<li
								key={item}
								className="border border-marketing-border px-2 py-1 font-mono text-xs text-marketing-fg"
							>
								{item}
							</li>
						))}
					</ul>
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
				<p className="mt-2 text-sm text-marketing-fg-muted">{copy.rag}</p>
			</div>
		</div>
	);
}
