// @vitest-environment jsdom
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OtpCard } from "@/components/auth/otp-card";

const state = vi.hoisted(() => ({
	params: new URLSearchParams(),
	replace: vi.fn(),
	cancel: vi.fn(),
	verifyTotp: vi.fn(),
	verifyBackupCode: vi.fn(),
	code: "123456",
	complete: (() => {}) as () => void,
}));
vi.mock("@/components/routing/link", () => ({
	default: ({ children, ...props }: React.ComponentProps<"a">) => (
		<a {...props}>{children}</a>
	),
}));

vi.mock("@/hooks/use-app-navigation", () => ({
	useSearchParams: () => state.params,
	useRouter: () => ({ replace: state.replace }),
}));
vi.mock("@/lib/auth/client", () => ({
	authClient: {
		$fetch: state.cancel,
		twoFactor: {
			verifyTotp: state.verifyTotp,
			verifyBackupCode: state.verifyBackupCode,
		},
	},
}));
vi.mock("@/components/ui/button", () => ({
	Button: ({
		loading,
		variant: _variant,
		...props
	}: ComponentProps<"button"> & { loading?: boolean; variant?: string }) => (
		<button {...props} disabled={props.disabled || loading} />
	),
}));
vi.mock("@/components/ui/input-otp", () => ({
	InputOTP: (props: {
		onComplete: (value: string) => void;
		onChange: (value: string) => void;
		disabled?: boolean;
		pattern?: string;
		maxLength?: number;
	}) => {
		state.complete = () => {
			props.onChange(state.code);
			props.onComplete(state.code);
		};
		return (
			<button
				type="button"
				data-testid="complete"
				disabled={props.disabled}
				data-pattern={props.pattern}
				onClick={state.complete}
			>
				Complete code
			</button>
		);
	},
	InputOTPGroup: () => null,
	InputOTPSeparator: () => null,
	InputOTPSlot: () => null,
}));

let root: Root;
let host: HTMLDivElement;
async function render(props: ComponentProps<typeof OtpCard> = {}) {
	await act(async () => root.render(<OtpCard {...props} />));
}
function button(name: string) {
	const found = [...host.querySelectorAll("button")].find(
		(item) => item.textContent === name,
	);
	if (!found) throw new Error(`Missing button ${name}`);
	return found;
}
async function click(element: HTMLElement) {
	await act(async () => element.click());
}
beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	state.params = new URLSearchParams();
	state.replace.mockReset();
	state.cancel.mockReset().mockResolvedValue({ data: { cancelled: true } });
	state.verifyTotp
		.mockReset()
		.mockResolvedValue({ error: { code: "INVALID_CODE" } });
	state.verifyBackupCode.mockReset();
	state.code = "123456";
	host = document.createElement("div");
	document.body.append(host);
	root = createRoot(host);
});

describe("two-factor challenge recovery", { concurrent: false }, () => {
	it("shows a recovery state when there is no pending challenge", async () => {
		await render({ challenge: false });
		expect(host.querySelector("h1")?.textContent).toBe("Sign in again");
		expect(host.querySelector('[data-testid="complete"]')).toBeNull();
		await click(button("Sign in again"));
		expect(state.replace).toHaveBeenCalledWith("/auth/sign-in");
	});
	it.each(["INVALID_TWO_FACTOR_COOKIE", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE"])(
		"recovers from %s",
		async (code) => {
			state.verifyTotp.mockResolvedValue({ error: { code } });
			await render();
			await click(button("Complete code"));
			expect(host.querySelector("h1")?.textContent).toBe("Sign in again");
		},
	);
	it("keeps an incorrect code retryable", async () => {
		await render();
		await click(button("Complete code"));
		expect(host.querySelector("h1")?.textContent).toBe("Verify your account");
		expect(button("Verify").disabled).toBe(false);
		expect(host.querySelector('[role="alert"]')).not.toBeNull();
	});
});

afterEach(async () => {
	await act(async () => root.unmount());
	host.remove();
	vi.unstubAllGlobals();
});
describe("two-factor operation serialization", { concurrent: false }, () => {
	it("blocks verification and duplicate cancellation while switching", async () => {
		let finish: (value: object) => void = () => {};
		state.cancel.mockImplementation(
			() =>
				new Promise((resolve) => {
					finish = resolve;
				}),
		);
		await render();
		const switcher = button("Use a different account");
		await act(async () => {
			switcher.click();
			switcher.click();
		});
		await act(async () => state.complete());
		expect(state.cancel).toHaveBeenCalledOnce();
		expect(state.verifyTotp).not.toHaveBeenCalled();
		expect(button("Verify").disabled).toBe(true);
		expect(button("Use a backup code instead").disabled).toBe(true);
		await act(async () => finish({ data: { cancelled: true } }));
	});
	it("blocks switching while verification is pending and permits retry after failure", async () => {
		let finish: (value: object) => void = () => {};
		state.verifyTotp.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = resolve;
				}),
		);
		await render();
		await click(button("Complete code"));
		await click(button("Use a different account"));
		expect(state.cancel).not.toHaveBeenCalled();
		expect(button("Use a different account").disabled).toBe(true);
		await act(async () => finish({ error: { code: "INVALID_CODE" } }));
		expect(button("Use a different account").disabled).toBe(false);
		await click(button("Use a different account"));
		expect(state.cancel).toHaveBeenCalledOnce();
	});
	it("keeps verification locked after success until navigation", async () => {
		window.history.replaceState(null, "", "/");
		state.params = new URLSearchParams({ redirectTo: "/#verified" });
		state.verifyTotp.mockResolvedValue({ data: { token: "test-only" } });
		await render();
		await click(button("Complete code"));
		await act(async () => state.complete());
		expect(state.verifyTotp).toHaveBeenCalledOnce();
		expect(button("Use a different account").disabled).toBe(true);
		expect(button("Verify").disabled).toBe(true);
	});
});

describe("two-factor form validation", { concurrent: false }, () => {
	it("normalizes pasted backup codes before verification", async () => {
		window.history.replaceState(null, "", "/");
		state.params = new URLSearchParams({ redirectTo: "/#verified" });
		state.verifyBackupCode.mockResolvedValue({ data: { token: "test-only" } });
		await render();
		await click(button("Use a backup code instead"));
		const input = host.querySelector<HTMLInputElement>(
			'input[placeholder="XXXXX-XXXXX"]',
		);
		if (!input) throw new Error("Missing backup-code input");
		await act(async () => {
			Object.getOwnPropertyDescriptor(
				HTMLInputElement.prototype,
				"value",
			)?.set?.call(input, "  ABCDE-12345  ");
			input.dispatchEvent(new Event("input", { bubbles: true }));
		});
		await click(button("Verify"));
		expect(state.verifyBackupCode).toHaveBeenCalledExactlyOnceWith({
			code: "ABCDE-12345",
		});
	});
	it.each(["abcdef", "12345", "1234567", "12 456", "１２３４５６"])(
		"rejects %s on automatic and manual submission",
		async (code) => {
			state.code = code;
			await render();
			await click(button("Complete code"));
			await click(button("Verify"));
			expect(state.verifyTotp).not.toHaveBeenCalled();
			expect(host.textContent).toContain(
				"Enter a six-digit authenticator code.",
			);
		},
	);
	it("submits a validated six-digit code once", async () => {
		await render();
		await click(button("Complete code"));
		expect(state.verifyTotp).toHaveBeenCalledExactlyOnceWith({
			code: "123456",
		});
		expect(
			host
				.querySelector('[data-testid="complete"]')
				?.getAttribute("data-pattern"),
		).toBe(REGEXP_ONLY_DIGITS);
	});
});

describe("two-factor account switching", { concurrent: false }, () => {
	it("explains an account mismatch instead of suggesting an endless retry", async () => {
		state.cancel.mockResolvedValueOnce({
			error: { code: "ACTIVE_ACCOUNT_CHANGED" },
		});
		await render();
		await click(button("Use a different account"));
		expect(host.querySelector('[role="alert"]')?.textContent).toContain(
			"Reload this page before continuing.",
		);
		expect(state.replace).not.toHaveBeenCalled();
	});
	it("preserves the safe destination without carrying transient tokens", async () => {
		state.params = new URLSearchParams({
			redirectTo: "/dashboard/settings?tab=security",
			token: "must-not-follow",
			error: "old-error",
		});
		await render();
		await click(button("Use a different account"));
		const target = new URL(
			state.replace.mock.calls[0]?.[0] as string,
			"https://app.invalid",
		);
		expect(target.searchParams.get("redirectTo")).toBe(
			"/dashboard/settings?tab=security",
		);
		expect(target.searchParams.has("token")).toBe(false);
		expect(target.searchParams.has("error")).toBe(false);
	});
	it("cancels on the server before returning to sign-in", async () => {
		await render();
		await click(button("Use a different account"));
		expect(state.cancel).toHaveBeenCalledExactlyOnceWith("/two-factor/cancel", {
			method: "POST",
			body: {},
		});
		expect(state.replace).toHaveBeenCalledWith("/auth/sign-in");
	});
	it.each(["returned", "thrown"])(
		"stays on verification and permits retry on a %s cancellation failure",
		async (kind) => {
			if (kind === "returned")
				state.cancel.mockResolvedValueOnce({
					error: { message: "Unavailable" },
				});
			else state.cancel.mockRejectedValueOnce(new Error("Offline"));
			await render();
			await click(button("Use a different account"));
			expect(state.replace).not.toHaveBeenCalled();
			expect(host.querySelector('[role="alert"]')?.textContent).toContain(
				"Please try again",
			);
			expect(button("Use a different account").disabled).toBe(false);
			await click(button("Use a different account"));
			expect(state.replace).toHaveBeenCalledOnce();
		},
	);
});
