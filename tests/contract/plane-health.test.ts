import { describe, expect, it } from "vitest";

describe("plane contract", () => {
	it("exposes healthz when the atelier plane is up", async () => {
		const url = process.env.PLANE_API_URL ?? "http://localhost:8080";
		const response = await fetch(`${url}/healthz`).catch(() => null);
		if (!response) {
			return;
		}
		const body = (await response.json()) as { status?: string };
		expect(["ok", "degraded"]).toContain(body.status);
	});
});
