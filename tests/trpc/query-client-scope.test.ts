import { describe, expect, it } from "vitest";

import {
	clearOrganizationScopedQueries,
	createQueryClient,
	getOrganizationScope,
	setOrganizationScope,
} from "@/trpc/query-client";

const organizationQueryKey = [["organization", "lead", "list"]] as const;
const userQueryKey = [["user", "getProfile"]] as const;

describe("organization-scoped query clients", () => {
	it("keeps each request's organization scope on its own QueryClient", () => {
		const first = createQueryClient("organization-a");
		const second = createQueryClient("organization-b");
		first.setQueryData(organizationQueryKey, "first");
		second.setQueryData(organizationQueryKey, "second");

		const firstHash = first.getQueryCache().getAll()[0]?.queryHash;
		const secondHash = second.getQueryCache().getAll()[0]?.queryHash;
		expect(firstHash).not.toBe(secondHash);
		expect(getOrganizationScope(first)).toBe("organization-a");
		expect(getOrganizationScope(second)).toBe("organization-b");

		clearOrganizationScopedQueries(first);
		setOrganizationScope(first, "organization-c");
		first.setQueryData(organizationQueryKey, "third");
		expect(first.getQueryCache().getAll()[0]?.queryHash).not.toBe(firstHash);
		expect(getOrganizationScope(second)).toBe("organization-b");
		expect(second.getQueryData(organizationQueryKey)).toBe("second");
	});

	it("does not scope user-level queries", () => {
		const first = createQueryClient("organization-a");
		const second = createQueryClient("organization-b");
		first.setQueryData(userQueryKey, "first");
		second.setQueryData(userQueryKey, "second");
		expect(first.getQueryCache().getAll()[0]?.queryHash).toBe(
			second.getQueryCache().getAll()[0]?.queryHash,
		);
	});
});
