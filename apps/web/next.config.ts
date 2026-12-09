import type { NextConfig } from "next";

const config: NextConfig = {
  // pacotes internos do monorepo são publicados como TypeScript
  transpilePackages: ["@arcano/rules", "@arcano/fx", "@arcano/lobby"],
  poweredByHeader: false,
  // capítulos longos e importação de livros em Markdown (até 5 MB) passam por Server Actions
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default config;
