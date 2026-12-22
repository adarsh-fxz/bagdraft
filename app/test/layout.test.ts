import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { PORTRAIT_QUERY } from "../src/scene/layout";

it("switches the canvas and the interface to the upright layout at the same width", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  expect(css).toContain(`@custom-variant portrait (@media ${PORTRAIT_QUERY});`);
});
