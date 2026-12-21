// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSignOut } from "@/hooks/use-sign-out";

const state = vi.hoisted(() => ({
	signOut: vi.fn(),
	clear: vi.fn(),
	error: vi.fn(),
}));
vi.mock("@/lib/auth/client", () => ({
	authClient: { signOut: state.signOut },
}));
vi.mock("@/config/auth.config", () => ({
	authConfig: { redirectAfterLogout: "/#signed-out" },
}));
vi.mock("@tanstack/react-query", () => ({
	useQueryClient: () => ({ clear: state.clear }),
}));
vi.mock("sonner", () => ({ toast: { error: state.error } }));

function Harness() {
	const { signOut, isSigningOut } = useSignOut();
	return (
		<button disabled={isSigningOut} onClick={() => void signOut()}>
			Sign out
		</button>
	);
}
let root: Root;
let host: HTMLDivElement;
beforeEach(async () => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	window.history.replaceState(null, "", "/");
	localStorage.clear();
	sessionStorage.clear();
	state.signOut.mockReset().mockResolvedValue({ data: { success: true } });
	state.clear.mockReset();
	state.error.mockReset();
	host = document.createElement("div");
	document.body.append(host);
	root = createRoot(host);
	await act(async () => root.render(<Harness />));
});
afterEach(async () => {
	await act(async () => root.unmount());
	host.remove();
	vi.unstubAllGlobals();
});
function button() {
	return host.querySelector("button")!;
}
async function click() {
	await act(async () => button().click());
}

describe("reliable sign-out", { concurrent: false }, () => {
	it("explains how to recover when another tab changed accounts", async () => {
		state.signOut.mockResolvedValueOnce({
			error: { code: "ACTIVE_ACCOUNT_CHANGED" },
		});
		await click();
		expect(state.error).toHaveBeenCalledWith(
			"Your account changed in another tab. Reload this page before continuing.",
		);
		expect(state.clear).not.toHaveBeenCalled();
	});
	it("completes logout even when browser storage is unavailable", async () => {
		const blocked = vi
			.spyOn(window, "localStorage", "get")
			.mockImplementation(() => {
				throw new Error("Storage blocked");
			});
		try {
			sessionStorage.setItem("private-draft", "private");
			await click();
			expect(state.clear).toHaveBeenCalledOnce();
			expect(sessionStorage.length).toBe(0);
			expect(window.location.hash).toBe("#signed-out");
			expect(state.error).not.toHaveBeenCalled();
		} finally {
			blocked.mockRestore();
		}
	});
	it.each(["returned", "thrown"])(
		"keeps private state and allows retry after a %s error",
		async (kind) => {
			localStorage.setItem("private-draft", "sensitive");
			if (kind === "returned")
				state.signOut.mockResolvedValueOnce({
					error: { message: "Unavailable" },
				});
			else state.signOut.mockRejectedValueOnce(new Error("Offline"));
			await click();
			expect(state.clear).not.toHaveBeenCalled();
			expect(localStorage.getItem("private-draft")).toBe("sensitive");
			expect(window.location.hash).toBe("");
			expect(state.error).toHaveBeenCalledOnce();
			expect(button().disabled).toBe(false);
			await click();
			expect(state.clear).toHaveBeenCalledOnce();
			expect(window.location.hash).toBe("#signed-out");
		},
	);

	it("ignores duplicate attempts and waits for server confirmation", async () => {
		let finish: (value: object) => void = () => {};
		state.signOut.mockImplementation(
			() =>
				new Promise((resolve) => {
					finish = resolve;
				}),
		);
		localStorage.setItem("private-draft", "sensitive");
		await act(async () => {
			button().click();
			button().click();
		});
		expect(state.signOut).toHaveBeenCalledOnce();
		expect(state.clear).not.toHaveBeenCalled();
		expect(localStorage.getItem("private-draft")).toBe("sensitive");
		await act(async () => finish({ data: { success: true } }));
		expect(state.clear).toHaveBeenCalledOnce();
		expect(localStorage.getItem("private-draft")).toBeNull();
		expect(button().disabled).toBe(true);
	});
	it("clears private browser data but retains device preferences", async () => {
		localStorage.setItem("theme", "dark");
		localStorage.setItem("cookie_consent", "accepted");
		localStorage.setItem("draft", "private");
		sessionStorage.setItem("draft", "private");
		await click();
		expect(localStorage.getItem("theme")).toBe("dark");
		expect(localStorage.getItem("cookie_consent")).toBe("accepted");
		expect(localStorage.getItem("draft")).toBeNull();
		expect(sessionStorage.length).toBe(0);
	});
});
