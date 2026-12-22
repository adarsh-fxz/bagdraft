"use client";

import { useEffect } from "react";

import { NoticeScreen } from "@/components/game/notice-screen";
import { Button } from "@/components/ui/button";

interface ErrorPageProps {
  error: unknown;
  retry: () => void;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  useEffect(() => console.error(error), [error]);
  return (
    <NoticeScreen title="Something broke" action={<Button onClick={retry}>Try again</Button>}>
      Your seat and your money are safe on Solana.
    </NoticeScreen>
  );
}
