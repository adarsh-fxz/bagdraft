"use client";

import type { ConfigAccount } from "@bagdraft/sdk";
import { useEffect, useState } from "react";

import { client } from "@/lib/chain";

let cached: Promise<ConfigAccount> | null = null;

/** Program config; buy-in and timing rarely change, so it is fetched once per page load. */
export function useConfig(): ConfigAccount | null {
  const [config, setConfig] = useState<ConfigAccount | null>(null);
  useEffect(() => {
    cached ??= client.fetchConfig();
    let cancelled = false;
    cached
      .then((value) => !cancelled && setConfig(value))
      .catch(() => {
        cached = null;
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return config;
}
