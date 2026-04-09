import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    proxyClientMaxBodySize: "25mb",
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
  async rewrites() {
    return [
      { source: "/c/:token", destination: "/call/:token" },
      { source: "/n/:token", destination: "/nda/:token" },
    ];
  },
};

export default nextConfig;
