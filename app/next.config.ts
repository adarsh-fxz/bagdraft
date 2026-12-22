import type { NextConfig } from "next";

const config: NextConfig = {
  // The SDK ships TypeScript source from the workspace.
  transpilePackages: ["@bagdraft/sdk"],
  reactStrictMode: true,
  // Share images read their fonts and pictures from disk at run time.
  outputFileTracingIncludes: { "/room/[id]/opengraph-image": ["./assets/share/**/*"] },
  turbopack: {
    // Anchor's browser bundle references `fs` in its Node-only wallet helper.
    resolveAlias: { fs: { browser: "./src/lib/empty-module.ts" } },
  },
};

export default config;
