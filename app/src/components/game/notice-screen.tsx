"use client";

import type { ComponentProps } from "react";

import { EMPTY_SCENE } from "@/scene/model";
import { Scene } from "@/scene/scene";

import { Notice } from "./notice";
import { TopBar } from "./top-bar";

/** A whole page that only carries a notice, beside the tree. */
export function NoticeScreen(props: ComponentProps<typeof Notice>) {
  return (
    <Scene model={{ ...EMPTY_SCENE, phase: "tree" }}>
      <TopBar />
      <main className="scene-stage">
        <Notice {...props} />
      </main>
    </Scene>
  );
}
