"use client";

import { type ReactNode, useEffect, useImperativeHandle, useRef, type Ref } from "react";

import { playEffect } from "@/audio/effects";
import { setUpSound } from "@/audio/store";

import type { SceneModel, ScenePhase } from "./model";
import { Stage } from "./stage";

const PLATE: Record<ScenePhase, string | null> = {
  title: "title",
  tree: "tree",
  gifts: "tree",
  race: null,
  podium: "dawn",
};

export interface SceneHandle {
  toss: (seat: number) => void;
}

interface SceneProps {
  model: SceneModel;
  ref?: Ref<SceneHandle>;
  children: ReactNode;
}

/**
 * A full-window game screen: background art, the live canvas, then the interface on top.
 * Keep one Scene mounted for a whole room so that motion carries across its phases.
 */
export function Scene({ model, ref, children }: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef(model);
  const plate = PLATE[model.phase];

  useEffect(() => setUpSound(), []);

  useEffect(() => {
    const instance = new Stage(canvas.current!, {
      play: playEffect,
      still: matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    instance.update(latest.current);
    stage.current = instance;
    return () => {
      stage.current = null;
      instance.destroy();
    };
  }, []);

  useEffect(() => {
    latest.current = model;
    stage.current?.update(model);
  }, [model]);

  useImperativeHandle(ref, () => ({ toss: (seat) => stage.current?.toss(seat) }), []);

  return (
    <div className="scene" data-phase={model.phase}>
      {plate && <div className="scene-plate" data-plate={plate} aria-hidden />}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      {children}
      <p className="scene-turn">Turn your phone upright to play.</p>
    </div>
  );
}
