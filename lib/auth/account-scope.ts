export const EXPECTED_ACCOUNT_HEADER = "x-auth-user-id";
export const ANONYMOUS_ACCOUNT = "anonymous";
export const ACCOUNT_CHANGED_MESSAGE =
	"Your account changed in another tab. Reload this page before continuing.";

export function matchesAccountScope(
	expected: string | null | undefined,
	actualUserId: string | null | undefined,
): boolean {
	return expected == null || expected === (actualUserId ?? ANONYMOUS_ACCOUNT);
}
