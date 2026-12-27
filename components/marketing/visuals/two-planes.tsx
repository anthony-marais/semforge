import { Figure } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";

const COPY: Localized<{
	saas: string;
	saasItems: readonly string[];
	door: string;
	doorBody: string;
	plane: string;
	planeItems: readonly string[];
}> = {
	en: {
		saas: "SaaS · control plane",
		saasItems: [
			"Accounts and roles",
			"Audit of activation and signature",
			"Dashboard, PDF, assistant",
			"No customer row stored",
		],
		door: "One JWT door",
		doorBody: "query_metric · signed Ossie · citation required",
		plane: "Data plane",
		planeItems: [
			"Postgres, MySQL, Stripe, HubSpot, CSV, documents",
			"Secrets and extracts",
			"dbt medallion · Bronze, Silver, Gold",
			"Signed Ossie · RAG on documents only",
		],
	},
	fr: {
		saas: "SaaS · control plane",
		saasItems: [
			"Comptes et rôles",
			"Audit de l’activation et de la signature",
			"Tableau de bord, PDF, assistant",
			"Aucune ligne client stockée",
		],
		door: "Une porte JWT",
		doorBody: "query_metric · Ossie signé · citation obligatoire",
		plane: "Data plane",
		planeItems: [
			"Postgres, MySQL, Stripe, HubSpot, CSV, documents",
			"Secrets et extraits",
			"Médaillon dbt · Bronze, Silver, Gold",
			"Ossie signé · RAG sur les documents seulement",
		],
	},
};

export function TwoPlanes({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];

	return (
		<Figure>
			<div className="grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
				<PlaneCard title={copy.saas} items={copy.saasItems} />
				<div className="flex flex-col items-center justify-center gap-2 border-y border-marketing-border px-4 py-4 lg:border-x lg:border-y-0">
					<p className="font-mono text-xs tracking-[0.12em] text-marketing-signal uppercase">
						{copy.door}
					</p>
					<p className="max-w-[12rem] text-center text-xs leading-5 text-marketing-fg-muted">
						{copy.doorBody}
					</p>
				</div>
				<PlaneCard title={copy.plane} items={copy.planeItems} />
			</div>
		</Figure>
	);
}

function PlaneCard({
	title,
	items,
}: {
	title: string;
	items: readonly string[];
}) {
	return (
		<div className="p-5 sm:p-6">
			<p className="font-display text-xl text-marketing-fg">{title}</p>
			<ul className="mt-4 space-y-2">
				{items.map((item) => (
					<li
						key={item}
						className="border border-marketing-border px-3 py-2 text-sm text-marketing-fg-muted"
					>
						{item}
					</li>
				))}
			</ul>
		</div>
	);
}
