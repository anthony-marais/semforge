export function metricTitle(name: string, label?: string | null): string {
	const source = (label && label !== name ? label : name).trim();
	const fromLabel = titleFromPhrase(source);
	if (fromLabel) return fromLabel;
	const fromName = titleFromMetricId(name);
	if (fromName) return fromName;
	if (source === name) return humanize(name);
	return source;
}

function titleFromPhrase(source: string): string | null {
	const count = source.match(/^(?:Count of|Nombre de) (.+)$/i);
	if (count?.[1]) return `Nombre de ${humanize(count[1])}`;
	const distinct = source.match(/^(?:Distincts? de|Distinct) (.+)$/i);
	if (distinct?.[1]) return `Distincts de ${humanize(distinct[1])}`;
	const sum = source.match(/^(?:Sum of|Somme de) (.+)$/i);
	if (sum?.[1]) return `Somme de ${humanize(sum[1])}`;
	const trailingCount = source.match(/^(.+) count$/i);
	if (trailingCount?.[1]) return `Nombre de ${humanize(trailingCount[1])}`;
	const trailingDistinct = source.match(/^(.+) distinct$/i);
	if (trailingDistinct?.[1])
		return `Distincts de ${humanize(trailingDistinct[1])}`;
	return null;
}

function titleFromMetricId(name: string): string | null {
	const count = name.match(/^(.*)_count$/);
	if (count?.[1]) return `Nombre de ${humanize(count[1])}`;
	const distinct = name.match(/^(.*)_distinct$/);
	if (distinct?.[1]) return `Distincts de ${humanize(distinct[1])}`;
	const sum = name.match(/^(.*)_sum_(.+)$/);
	if (sum?.[2]) return `Somme de ${humanize(sum[2])}`;
	return null;
}

function humanize(value: string): string {
	return value.replaceAll("_", " ");
}
