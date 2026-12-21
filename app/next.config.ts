import type { NextConfig } from "next";

const config: NextConfig = {
  // The SDK ships TypeScript source from the workspace.
  transpilePackages: ["@bagdraft/sdk"],
  reactStrictMode: true,
  turbopack: {
    // Anchor's browser bundle references `fs` in its Node-only wallet helper.
    resolveAlias: { fs: { browser: "./src/lib/empty-module.ts" } },
  },
};

export default config;
