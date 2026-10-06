import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private pages: nothing there is useful in search results.
      disallow: ["/internal", "/pesan", "/pesanan", "/profil", "/masuk", "/daftar"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
