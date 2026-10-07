import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// VS Code port forwarding serves the dev server at https://<id>-3000.<region>.devtunnels.ms. The
// tunnel tells Next.js the page is on the tunnel host (x-forwarded-host) but rewrites the browser's
// Origin header to the local address, so Next.js sees a mismatch and rejects every Server Action
// (sign-in included) with "Invalid Server Actions request". Trusting the local addresses and the
// tunnel host fixes that. Development server only; production keeps the strict same-origin check.
const DEV_TUNNEL_HOSTS = ["**.devtunnels.ms"];
const devPort = process.env.PORT ?? "3000";
const DEV_LOCAL_ORIGINS = [`localhost:${devPort}`, `127.0.0.1:${devPort}`];

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return {};
  return {
    allowedDevOrigins: DEV_TUNNEL_HOSTS,
    experimental: { serverActions: { allowedOrigins: [...DEV_TUNNEL_HOSTS, ...DEV_LOCAL_ORIGINS] } },
  };
}
