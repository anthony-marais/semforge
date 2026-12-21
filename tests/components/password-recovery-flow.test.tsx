// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ResetPasswordCard } from "@/components/auth/reset-password-card";

const state = vi.hoisted(() => ({ params: new URLSearchParams() }));
vi.mock("@/components/routing/link", () => ({
	default: ({ children, ...props }: React.ComponentProps<"a">) => (
		<a {...props}>{children}</a>
	),
}));

vi.mock("@/hooks/use-app-navigation", () => ({
	useSearchParams: () => state.params,
}));
vi.mock("@/lib/auth/client", () => ({
	authClient: { resetPassword: vi.fn() },
}));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	host = document.createElement("div");
	document.body.append(host);
	root = createRoot(host);
});
afterEach(async () => {
	await act(async () => root.unmount());
	host.remove();
	vi.unstubAllGlobals();
});
describe("reset-link navigation", { concurrent: false }, () => {
	it("recovers when a valid reset link replaces an expired link without remounting", async () => {
		state.params = new URLSearchParams({ error: "INVALID_TOKEN" });
		await act(async () => root.render(<ResetPasswordCard />));
		expect(host.textContent).toContain("Request a new reset link");
		state.params = new URLSearchParams({ token: "new-valid-token" });
		await act(async () => root.render(<ResetPasswordCard />));
		expect(host.querySelector('input[type="password"]')).not.toBeNull();
	});
	it("does not keep the password form when the current link becomes invalid", async () => {
		state.params = new URLSearchParams({ token: "valid-token" });
		await act(async () => root.render(<ResetPasswordCard />));
		state.params = new URLSearchParams({ error: "INVALID_TOKEN" });
		await act(async () => root.render(<ResetPasswordCard />));
		expect(host.querySelector('input[type="password"]')).toBeNull();
		expect(host.textContent).toContain("Request a new reset link");
	});
});
