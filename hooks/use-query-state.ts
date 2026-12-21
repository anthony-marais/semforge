import { useLocation, useRouter } from "@tanstack/react-router";

export {
	parseAsArrayOf,
	parseAsInteger,
	parseAsJson,
	parseAsString,
	parseAsStringLiteral,
} from "nuqs/server";

type QueryParser<T> = {
	parse: (value: string) => T | null;
	serialize: (value: T) => string;
	defaultValue?: T;
	eq?: (left: T, right: T) => boolean;
};

type Setter<T> = (next: T | null | ((current: T) => T | null)) => void;

export function useQueryState(
	key: string,
): [string | null, Setter<string | null>];
export function useQueryState<T>(
	key: string,
	parser: QueryParser<T> & { defaultValue: T },
): [T, Setter<T>];
export function useQueryState<T>(
	key: string,
	parser: QueryParser<T>,
): [T | null, Setter<T | null>];
export function useQueryState<T>(key: string, parser?: QueryParser<T>) {
	const search = useLocation({ select: (location) => location.searchStr });
	const router = useRouter();
	const rawValue = new URLSearchParams(search).get(key);
	const value =
		rawValue === null
			? (parser?.defaultValue ?? null)
			: ((parser ? parser.parse(rawValue) : (rawValue as T)) ??
				parser?.defaultValue ??
				null);

	const setValue = (next: T | null | ((current: T | null) => T | null)) => {
		const nextValue =
			typeof next === "function"
				? (next as (current: T | null) => T | null)(value)
				: next;
		const location = router.history.location;
		const params = new URLSearchParams(location.search);
		const isDefault =
			nextValue !== null &&
			parser?.defaultValue !== undefined &&
			(parser.eq?.(nextValue, parser.defaultValue) ??
				nextValue === parser.defaultValue);
		if (nextValue === null || isDefault) {
			params.delete(key);
		} else {
			params.set(key, parser?.serialize(nextValue) ?? String(nextValue));
		}
		const query = params.toString();
		router.history.replace(
			`${location.pathname}${query ? `?${query}` : ""}${location.hash}`,
		);
	};

	return [value, setValue] as const;
}
