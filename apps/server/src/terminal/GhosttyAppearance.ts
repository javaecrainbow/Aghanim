/**
 * Reads how Ghostty on this machine draws a terminal, so T3 Code's terminals can match it.
 *
 * Ghostty prints its effective configuration itself: every config file merged in its own order
 * and the theme expanded into colors. Asking it avoids reimplementing that resolution.
 *
 * @module GhosttyAppearance
 */
import type { GhosttyTerminalAppearance } from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as ProcessRunner from "../processRunner.ts";

// A desktop-launched server does not inherit a shell PATH, so the app bundle is tried as well.
const MACOS_APP_BINARY = "/Applications/Ghostty.app/Contents/MacOS/ghostty";
const SHOW_CONFIG_TIMEOUT = "5 seconds";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const CURSOR_STYLES = ["bar", "block", "underline", "block_hollow"] as const;
const ANSI_COLOR_COUNT = 16;

const hexColor = (value: string | undefined) =>
  value !== undefined && HEX_COLOR.test(value) ? value.toLowerCase() : null;

/** Parses the `key = value` lines of `ghostty +show-config`; a later line replaces an earlier one. */
export function parseGhosttyShowConfig(output: string): GhosttyTerminalAppearance {
  const fontFamilies: string[] = [];
  const palette = new Map<number, string>();
  const values = new Map<string, string>();
  for (const line of output.split("\n")) {
    const separator = line.indexOf("=");
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (key === "font-family") {
      // An empty value clears the families listed before it.
      if (value === "") fontFamilies.length = 0;
      else fontFamilies.push(value);
    } else if (key === "palette") {
      const [index, color] = value.split("=");
      const hex = hexColor(color?.trim());
      if (hex !== null) palette.set(Number(index), hex);
    } else {
      values.set(key, value);
    }
  }
  const fontSize = Number(values.get("font-size"));
  const cursorStyle = CURSOR_STYLES.find((style) => style === values.get("cursor-style")) ?? null;
  const cursorBlink = values.get("cursor-style-blink");
  const ansiColors = Array.from({ length: ANSI_COLOR_COUNT }, (_, index) => palette.get(index));
  const copyOnSelect = values.get("copy-on-select");
  return {
    fontFamilies,
    fontSize: Number.isFinite(fontSize) && fontSize > 0 ? fontSize : null,
    background: hexColor(values.get("background")),
    foreground: hexColor(values.get("foreground")),
    cursorColor: hexColor(values.get("cursor-color")),
    selectionBackground: hexColor(values.get("selection-background")),
    palette: ansiColors.every((color) => color !== undefined) ? ansiColors : [],
    cursorStyle,
    cursorBlink: cursorBlink === "true" ? true : cursorBlink === "false" ? false : null,
    copyOnSelect: copyOnSelect === "true" || copyOnSelect === "clipboard",
  };
}

export class GhosttyAppearance extends Context.Service<
  GhosttyAppearance,
  {
    /** Null when this machine has no Ghostty, or it could not print its configuration. */
    readonly read: () => Effect.Effect<GhosttyTerminalAppearance | null>;
  }
>()("t3/terminal/GhosttyAppearance") {}

const make = Effect.gen(function* () {
  const platform = yield* HostProcess.Platform;
  const runner = yield* ProcessRunner.ProcessRunner;
  const commands = platform === "darwin" ? ["ghostty", MACOS_APP_BINARY] : ["ghostty"];

  const showConfig = (command: string) =>
    runner
      .run({
        command,
        args: ["+show-config"],
        timeout: SHOW_CONFIG_TIMEOUT,
        timeoutBehavior: "timedOutResult",
      })
      .pipe(
        Effect.map((output) => (output.timedOut || output.code !== 0 ? null : output.stdout)),
        Effect.orElseSucceed(() => null),
      );

  const read = Effect.fn("GhosttyAppearance.read")(function* () {
    for (const command of commands) {
      const output = yield* showConfig(command);
      if (output !== null) return parseGhosttyShowConfig(output);
    }
    return null;
  });

  return GhosttyAppearance.of({ read });
});

export const layer = Layer.effect(GhosttyAppearance, make);
