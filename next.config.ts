import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

function getLanHosts(): string[] {
  const hosts = new Set<string>(["*.trycloudflare.com", "127.0.0.1", "localhost"]);
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/^https?:\/\//, "").split(":")[0];
  if (configured) hosts.add(configured);

  const nets = networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === "IPv4" && !net.internal) {
        hosts.add(net.address);
      }
    }
  }
  return [...hosts];
}

const nextConfig: NextConfig = {
  // מאפשר טעינת JS/HMR מהטלפון (LAN / Cloudflare Tunnel) בזמן פיתוח
  allowedDevOrigins: getLanHosts(),
  webpack: (config) => {
    // Web Worker (image stitching) — globalObject for browser workers
    config.output = config.output ?? {};
    config.output.globalObject = "self";
    return config;
  },
};

export default nextConfig;
