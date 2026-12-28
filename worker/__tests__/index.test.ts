import { describe, expect, it, vi } from "vitest";
import worker, { type Env } from "../index";

describe("Worker /polityka-prywatnosci", () => {
  const createEnv = (): Env => ({
    ASSETS: { fetch: vi.fn(async () => new Response("asset-ok")) } as unknown as Fetcher,
  });

  it("serves Polish privacy policy HTML with security headers and required Google Play disclosures", async () => {
    const env = createEnv();

    for (const path of ["/polityka-prywatnosci", "/polityka-prywatnosci/"]) {
      const response = await worker.fetch(
        new Request(`https://ciezary.softica.pl${path}`),
        env
      );

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("X-Frame-Options")).toBe("DENY");
      expect(response.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
      expect(response.headers.get("Permissions-Policy")).toContain("camera=()");
      expect(response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
      expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'none'");

      const html = await response.text();
      expect(html).toContain("Ciężary");
      expect(html).toContain("pl.softica.ciezary");
      expect(html).toContain("ciezary.softica.pl");
      expect(html).toContain("Cloudflare");
      expect(html).toContain("Android Vitals");
      expect(html).toContain("SQLite");
      expect(html).toContain("localStorage");
      expect(html).toContain("mailto:info@softica.pl");
      expect(html).not.toContain("github.com/stricte/ciezary");
    }

    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it("supports HEAD and rejects POST on /polityka-prywatnosci", async () => {
    const env = createEnv();

    const headRes = await worker.fetch(
      new Request("https://ciezary.softica.pl/polityka-prywatnosci", { method: "HEAD" }),
      env
    );
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get("X-Frame-Options")).toBe("DENY");
    expect(await headRes.text()).toBe("");

    const postRes = await worker.fetch(
      new Request("https://ciezary.softica.pl/polityka-prywatnosci", { method: "POST" }),
      env
    );
    expect(postRes.status).toBe(405);
    expect(postRes.headers.get("Allow")).toBe("GET, HEAD");
    expect(postRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("delegates regular web app routes to static ASSETS binding", async () => {
    const env = createEnv();
    const request = new Request("https://ciezary.softica.pl/");

    const response = await worker.fetch(request, env);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("asset-ok");
    expect(env.ASSETS.fetch).toHaveBeenCalledWith(request);
  });
});
