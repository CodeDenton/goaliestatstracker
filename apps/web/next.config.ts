import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A night's share card is drawn per request from the photo and fonts in assets/, so they ship with that function.
  outputFileTracingIncludes: { "/night/[date]/opengraph-image": ["./assets/**/*"] },
};

export default nextConfig;
