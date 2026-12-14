import { createExecutionContext, env, waitOnExecutionContext } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "../src/index";

/**
 * /ads.txt is built from the ADSENSE_PUB_ID var so the publisher ID stays out
 * of the public repo. wrangler.jsonc ships it empty, so forks and local dev
 * must 404; only a deploy that injects a valid ID serves the AdSense line.
 */
async function fetchAdsTxt(overrides: Partial<Env> = {}): Promise<Response> {
	const ctx = createExecutionContext();
	const res = await worker.fetch(new Request("http://localhost/ads.txt"), { ...env, ...overrides } as Env, ctx);
	await waitOnExecutionContext(ctx);
	return res;
}

describe("/ads.txt", () => {
	it("404s when ADSENSE_PUB_ID is unset (the public default)", async () => {
		const res = await fetchAdsTxt();
		expect(res.status).toBe(404);
	});

	it("404s on a malformed ID rather than publishing a bad line", async () => {
		const res = await fetchAdsTxt({ ADSENSE_PUB_ID: "ca-pub-123" } as Partial<Env>);
		expect(res.status).toBe(404);
	});

	it("serves the AdSense line when a valid ID is configured", async () => {
		const res = await fetchAdsTxt({ ADSENSE_PUB_ID: " pub-0000000000000001 " } as Partial<Env>);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("text/plain");
		expect(await res.text()).toBe("google.com, pub-0000000000000001, DIRECT, f08c47fec0942fa0\n");
	});
});
