import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// VS Code port forwarding serves the dev server at https://<id>-3000.<region>.devtunnels.ms but
// forwards it as localhost:3000. Next.js rejects Server Actions whose Origin differs from the Host,
// so sign-in and every form fail through the tunnel unless its host is allowed. Development only.
const DEV_TUNNEL_HOSTS = ["**.devtunnels.ms"];

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return {};
  return {
    allowedDevOrigins: DEV_TUNNEL_HOSTS,
    experimental: { serverActions: { allowedOrigins: DEV_TUNNEL_HOSTS } },
  };
}
