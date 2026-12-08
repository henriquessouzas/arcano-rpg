import type { NextConfig } from "next";

const config: NextConfig = {
  // pacotes internos do monorepo são publicados como TypeScript
  transpilePackages: ["@arcano/rules", "@arcano/fx"],
  poweredByHeader: false,
};

export default config;
