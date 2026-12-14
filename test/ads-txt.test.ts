import { createExecutionContext, env, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "../src/index";

/**
 * /ads.txt is built from the ADSENSE_PUB_ID Worker secret so the publisher ID
 * stays out of the public repo. Without the secret (forks, staging, local dev)
 * it must 404; only a Worker with a valid ID set serves the AdSense line.
 */
async function fetchAdsTxt(overrides: Record<string, string> = {}): Promise<Response> {
	const ctx = createExecutionContext();
	const res = await worker.fetch(new Request("http://localhost/ads.txt"), { ...env, ...overrides } as Env, ctx);
	await waitOnExecutionContext(ctx);
	return res;
}

describe("/ads.txt", () => {
	it("404s when the ADSENSE_PUB_ID secret is not set", async () => {
		const res = await fetchAdsTxt();
		expect(res.status).toBe(404);
	});

	it("404s on a malformed ID rather than publishing a bad line", async () => {
		const res = await fetchAdsTxt({ ADSENSE_PUB_ID: "ca-pub-123" });
		expect(res.status).toBe(404);
	});

	it("serves the AdSense line when a valid ID is configured", async () => {
		const res = await fetchAdsTxt({ ADSENSE_PUB_ID: " pub-0000000000000001 " });
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("text/plain");
		expect(await res.text()).toBe("google.com, pub-0000000000000001, DIRECT, f08c47fec0942fa0\n");
	});
});
