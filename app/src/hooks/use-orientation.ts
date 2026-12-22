"use client";

import { useSyncExternalStore } from "react";

import { type Orientation, orientationNow, watchOrientation } from "@/scene/layout";

/** Which of the two stage layouts the window shows; landscape while rendering on the server. */
export const useOrientation = (): Orientation =>
  useSyncExternalStore(watchOrientation, orientationNow, () => "landscape");
