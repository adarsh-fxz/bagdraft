import type { Metadata } from "next";
import Link from "next/link";

import { NoticeScreen } from "@/components/game/notice-screen";
import { buttonStyle } from "@/components/ui/button";

export const metadata: Metadata = { title: "BAGDRAFT: page not found" };

export default function NotFound() {
  return (
    <NoticeScreen
      title="Nothing under this tree"
      action={
        <Link href="/" className={buttonStyle()}>
          Go to the start
        </Link>
      }
    >
      This page does not exist.
    </NoticeScreen>
  );
}
