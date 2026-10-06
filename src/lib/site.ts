/** Public address of the site, for the sitemap and link previews. Set SITE_URL when deploying. */
export function siteUrl(): string {
  return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
