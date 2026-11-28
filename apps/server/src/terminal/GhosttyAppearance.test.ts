import { assert, it } from "@effect/vitest";

import { parseGhosttyShowConfig } from "./GhosttyAppearance.ts";

const ansi = Array.from(
  { length: 16 },
  (_, index) => `#0000${index.toString(16).padStart(2, "0")}`,
);

it("reads the appearance Ghostty prints for its effective configuration", () => {
  const appearance = parseGhosttyShowConfig(
    [
      "font-family = Fallback Mono",
      "font-family = ",
      "font-family = Maple Mono NF",
      "font-family = Maple Mono NF CN",
      "font-size = 13",
      "font-size = 14",
      "theme = Catppuccin Mocha",
      "background = #1E1E2E",
      "foreground = #cdd6f4",
      "cursor-color = #f5e0dc",
      "selection-background = #f5e0dc",
      ...ansi.map((color, index) => `palette = ${index}=${color}`),
      "palette = 16=#000000",
      "cursor-style = bar",
      "cursor-style-blink = true",
      "copy-on-select = clipboard",
      "keybind = cmd+d=new_split:right",
    ].join("\n"),
  );
  assert.deepStrictEqual(appearance, {
    fontFamilies: ["Maple Mono NF", "Maple Mono NF CN"],
    fontSize: 14,
    background: "#1e1e2e",
    foreground: "#cdd6f4",
    cursorColor: "#f5e0dc",
    selectionBackground: "#f5e0dc",
    palette: ansi,
    cursorStyle: "bar",
    cursorBlink: true,
    copyOnSelect: true,
  });
});

it("leaves Ghostty's own defaults unset", () => {
  const appearance = parseGhosttyShowConfig(
    [
      "font-size = 13",
      "cursor-color = cell-foreground",
      "cursor-style = block",
      "cursor-style-blink = ",
      "copy-on-select = false",
      "palette = 0=#000000",
    ].join("\n"),
  );
  assert.deepStrictEqual(appearance, {
    fontFamilies: [],
    fontSize: 13,
    background: null,
    foreground: null,
    cursorColor: null,
    selectionBackground: null,
    palette: [],
    cursorStyle: "block",
    cursorBlink: null,
    copyOnSelect: false,
  });
});
