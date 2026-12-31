import { Figure, WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	window: string;
	question: string;
	answer: string;
	definition: string;
	controls: string;
	citation: string;
	version: string;
	period: string;
	quality: string;
	refuse: string;
	catalog: string;
	objects: readonly string[];
	rag: string;
}> = {
	en: {
		window: "Assistant · proof folder",
		question: "What was MRR in March 2025?",
		answer:
			"16 536,41 €. Cited from the signed metric. The model did not compute it.",
		definition: "Definition",
		controls: "Controls",
		citation: "Citation",
		version: "published model · version 1",
		period: "Period 2025-03 · quality pass",
		quality: "mrr@1 · freshness 2 h",
		refuse: "If the metric is unsigned, the assistant stays quiet.",
		catalog: "Signed Ossie catalogue",
		objects: ["mrr", "arr", "paying_accounts"],
		rag: "RAG cites documents. A document never produces an amount.",
	},
	fr: {
		window: "Assistant · dossier de preuve",
		question: "Quel est le MRR de mars 2025 ?",
		answer:
			"16 536,41 €. Cité depuis la métrique signée. Le modèle ne l’a pas calculé.",
		definition: "Définition",
		controls: "Contrôles",
		citation: "Citation",
		version: "published model · version 1",
		period: "Période 2025-03 · qualité ok",
		quality: "mrr@1 · fraîcheur 2 h",
		refuse: "Si la métrique n’est pas signée, l’assistant se tait.",
		catalog: "Catalogue Ossie signé",
		objects: ["mrr", "arr", "paying_accounts"],
		rag: "Le RAG cite des documents. Un document ne produit aucun montant.",
	},
};

export function AssistantDossier({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.window} />
				<div className="grid lg:grid-cols-[minmax(0,1fr)_16rem]">
					<div className="space-y-4 p-5">
						<p className="ml-6 border border-marketing-border p-3 text-sm text-marketing-fg">
							{copy.question}
						</p>
						<div className="mr-6 border border-marketing-border p-3">
							<p className="text-sm leading-6 text-marketing-fg-muted">
								{copy.answer}
							</p>
							<p className="metric-figure mt-3 font-display text-3xl text-marketing-fg">
								{RECETTE.signedMrr}
							</p>
						</div>
						<div className="grid gap-3 sm:grid-cols-3">
							<DossierCard title={copy.definition} body={copy.version} />
							<DossierCard title={copy.controls} body={copy.period} />
							<DossierCard title={copy.citation} body={copy.quality} />
						</div>
						<p className="text-sm text-marketing-fg-muted">{copy.refuse}</p>
						<p className="text-sm text-marketing-fg-muted">{copy.rag}</p>
					</div>
					<aside className="border-t border-marketing-border p-5 lg:border-t-0 lg:border-l">
						<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.catalog}
						</p>
						<ul className="mt-3 space-y-2">
							{copy.objects.map((item) => (
								<li
									key={item}
									className="border border-marketing-border px-3 py-2 font-mono text-xs text-marketing-fg"
								>
									{item}
								</li>
							))}
						</ul>
					</aside>
				</div>
			</div>
		</Figure>
	);
}

function DossierCard({ title, body }: { title: string; body: string }) {
	return (
		<div className="border border-marketing-border p-3">
			<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
				{title}
			</p>
			<p className="mt-2 text-sm text-marketing-fg">{body}</p>
		</div>
	);
}
