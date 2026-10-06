import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("robots and sitemap [landing-page/AC-5]", () => {
  it("keeps every private page out of search results and allows the rest", () => {
    const { rules } = robots();
    const rule = Array.isArray(rules) ? rules[0] : rules;

    expect(rule.allow).toBe("/");
    expect(rule.disallow).toEqual(
      expect.arrayContaining(["/internal", "/pesan", "/pesanan", "/profil", "/masuk", "/daftar"]),
    );
  });

  it("lists the landing page in the sitemap, on the configured site address", () => {
    vi.stubEnv("SITE_URL", "https://alenlaundry.example/");

    expect(sitemap().map((entry) => entry.url)).toEqual(["https://alenlaundry.example"]);
    expect(robots().sitemap).toBe("https://alenlaundry.example/sitemap.xml");
  });

  it("falls back to localhost when SITE_URL is not set", () => {
    vi.stubEnv("SITE_URL", "");
    delete process.env.SITE_URL;

    expect(sitemap()[0].url).toBe("http://localhost:3000");
  });
});
