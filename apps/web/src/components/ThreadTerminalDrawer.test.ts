import { describe, expect, it, vi } from "vite-plus/test";
import {
  applyTerminalAttachStreamEvent,
  combineTerminalSessionState,
  EMPTY_TERMINAL_BUFFER_STATE,
  INITIAL_TERMINAL_OUTPUT_CURSOR,
  nextTerminalAttachSeedState,
} from "@t3tools/client-runtime/state/terminal";

import {
  shouldHandleTerminalExit,
  synchronizeTerminalOutput,
  synchronizeTerminalSession,
  terminalThemeWithGhostty,
} from "./ThreadTerminalDrawer";

describe("terminal selection actions", () => {
  it("handles an exit that lands while the terminal surface is still loading", () => {
    expect(shouldHandleTerminalExit("exited", "running", false, 1)).toBe(true);
    expect(shouldHandleTerminalExit("exited", "exited", false, 1)).toBe(false);
    expect(shouldHandleTerminalExit("closed", "running", true, 1)).toBe(false);
  });
});

it("retains visible output and selection until a replacement subscription receives its snapshot", () => {
  const terminal = {
    resetAndWrite: vi.fn(),
    write: vi.fn(),
    getSelection: vi.fn(() => "selected"),
    getSelectionCellCount: vi.fn(() => 8),
    clearSelection: vi.fn(),
  };
  const snapshot = {
    threadId: "thread",
    terminalId: "term-1",
    cwd: "/repo",
    worktreePath: null,
    status: "running" as const,
    pid: 123,
    history: "host output",
    exitCode: null,
    exitSignal: null,
    label: "Terminal 1",
    updatedAt: "2026-09-05T00:00:00.000Z",
  };
  const attached = applyTerminalAttachStreamEvent(nextTerminalAttachSeedState(), {
    type: "snapshot",
    snapshot,
  });
  const cursor = synchronizeTerminalOutput(terminal, attached, INITIAL_TERMINAL_OUTPUT_CURSOR);
  expect(terminal.resetAndWrite).toHaveBeenLastCalledWith("host output");
  terminal.resetAndWrite.mockClear();
  terminal.clearSelection.mockClear();

  const pending = combineTerminalSessionState(
    { ...snapshot, hasRunningSubprocess: false },
    EMPTY_TERMINAL_BUFFER_STATE,
  );
  expect(pending.status).toBe("running");
  expect(synchronizeTerminalOutput(terminal, pending, cursor)).toBe(cursor);
  expect(terminal.resetAndWrite).not.toHaveBeenCalled();
  expect(terminal.write).not.toHaveBeenCalled();
  expect(terminal.clearSelection).not.toHaveBeenCalled();

  const observed = applyTerminalAttachStreamEvent(nextTerminalAttachSeedState(), {
    type: "snapshot",
    snapshot: { ...snapshot, history: "host output\nobserved output" },
  });
  const observedCursor = synchronizeTerminalOutput(terminal, observed, cursor);
  expect(terminal.resetAndWrite).toHaveBeenLastCalledWith("host output\nobserved output");

  const cleared = applyTerminalAttachStreamEvent(observed, {
    type: "cleared",
    threadId: "thread",
    terminalId: "term-1",
  });
  terminal.resetAndWrite.mockClear();
  synchronizeTerminalOutput(terminal, cleared, observedCursor);
  expect(terminal.resetAndWrite).not.toHaveBeenCalled();
  expect(terminal.write).toHaveBeenLastCalledWith("\u001b[H\u001b[2J\u001b[3J");
});

it("reports an attach failure that leaves the output unchanged", () => {
  const terminal = {
    resetAndWrite: vi.fn(),
    write: vi.fn(),
    getSelection: vi.fn(() => "selected"),
    getSelectionCellCount: vi.fn(() => 8),
    clearSelection: vi.fn(),
  };
  const previous = { ...EMPTY_TERMINAL_BUFFER_STATE, error: null };
  const failed = { ...previous, error: "Terminal attach failed" };

  expect(
    synchronizeTerminalSession(terminal, previous, failed, INITIAL_TERMINAL_OUTPUT_CURSOR),
  ).toBe(INITIAL_TERMINAL_OUTPUT_CURSOR);
  expect(terminal.write).toHaveBeenCalledWith("\r\n[terminal] Terminal attach failed\r\n");
  expect(terminal.resetAndWrite).not.toHaveBeenCalled();
  expect(terminal.getSelection).not.toHaveBeenCalled();
  expect(terminal.getSelectionCellCount).not.toHaveBeenCalled();
  expect(terminal.clearSelection).not.toHaveBeenCalled();

  const snapshot = {
    threadId: "thread",
    terminalId: "term-1",
    cwd: "/repo",
    worktreePath: null,
    status: "error" as const,
    pid: null,
    history: "",
    exitCode: null,
    exitSignal: null,
    label: "Terminal",
    updatedAt: "2026-11-15T00:00:00.000Z",
    error: "Terminal attach failed",
  };
  const attached = applyTerminalAttachStreamEvent(nextTerminalAttachSeedState(), {
    type: "snapshot",
    snapshot,
  });
  const cursor = synchronizeTerminalSession(
    terminal,
    failed,
    attached,
    INITIAL_TERMINAL_OUTPUT_CURSOR,
  );
  terminal.write.mockClear();
  const reconnected = applyTerminalAttachStreamEvent(attached, { type: "snapshot", snapshot });
  synchronizeTerminalSession(terminal, attached, reconnected, cursor);
  expect(terminal.resetAndWrite).toHaveBeenLastCalledWith("");
  expect(terminal.write).toHaveBeenCalledWith("\r\n[terminal] Terminal attach failed\r\n");
});

it("lays Ghostty's look over the app theme and keeps what Ghostty leaves unset", () => {
  const appTheme = {
    foreground: { r: 1, g: 1, b: 1 },
    background: { r: 2, g: 2, b: 2 },
    cursor: { r: 3, g: 3, b: 3 },
    palette: [{ r: 4, g: 4, b: 4 }],
    selectionBackground: "rgba(0, 0, 0, 0.2)",
  };
  const unset = {
    fontFamilies: [],
    fontSize: null,
    background: null,
    foreground: null,
    cursorColor: null,
    selectionBackground: null,
    palette: [],
    cursorStyle: null,
    cursorBlink: null,
    copyOnSelect: false,
  };
  expect(terminalThemeWithGhostty(appTheme, null)).toBe(appTheme);
  expect(terminalThemeWithGhostty(appTheme, unset)).toEqual(appTheme);
  expect(
    terminalThemeWithGhostty(appTheme, {
      ...unset,
      background: "#1e1e2e",
      cursorColor: "#f5e0dc",
      selectionBackground: "#f5e0dc",
      palette: ["#45475a"],
      cursorStyle: "bar",
      cursorBlink: false,
    }),
  ).toEqual({
    foreground: appTheme.foreground,
    background: { r: 30, g: 30, b: 46 },
    cursor: { r: 245, g: 224, b: 220 },
    palette: [{ r: 69, g: 71, b: 90 }],
    // Translucent: the renderer keeps each cell's own text color under a selection.
    selectionBackground: "rgba(245, 224, 220, 0.3)",
    cursorStyle: "bar",
    cursorBlink: false,
  });
});
