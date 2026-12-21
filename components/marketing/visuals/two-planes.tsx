import { Figure } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";

const COPY: Localized<{
	saas: string;
	saasItems: readonly string[];
	door: string;
	plane: string;
	planeItems: readonly string[];
}> = {
	en: {
		saas: "SaaS · control plane",
		saasItems: ["Accounts", "Roles", "Audit", "No customer row"],
		door: "One JWT door",
		plane: "Data plane",
		planeItems: ["Sources", "Secrets", "Bronze", "Gold"],
	},
	fr: {
		saas: "SaaS · control plane",
		saasItems: ["Comptes", "Rôles", "Audit", "Aucune ligne client"],
		door: "Une porte JWT",
		plane: "Data plane",
		planeItems: ["Sources", "Secrets", "Bronze", "Gold"],
	},
};

export function TwoPlanes({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];

	return (
		<Figure>
			<div className="grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
				<PlaneCard title={copy.saas} items={copy.saasItems} />
				<div className="flex items-center justify-center border-y border-marketing-border px-4 py-3 lg:border-x lg:border-y-0">
					<p className="font-mono text-xs tracking-[0.12em] text-marketing-signal uppercase">
						{copy.door}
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
