import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf"],
  outputFileTracingIncludes: {
    "/api/**": ["./templates/**/*", "./data/**/*"],
  },
};

export default nextConfig;
