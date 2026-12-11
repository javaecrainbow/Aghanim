// @effect-diagnostics nodeBuiltinImport:off - parses the launch line with a real /bin/sh.
import * as NodeChildProcess from "node:child_process";

import { expect, it } from "@effect/vitest";

import { cliLaunchCommand, cliShellDialect } from "./CliThreadService.ts";

it("quotes the CLI launch line so a prompt reaches the CLI as typed", () => {
  const prompt = `-it's $HOME \`id\` "quoted" ; exit\nsecond line`;
  const command = cliLaunchCommand({
    dialect: cliShellDialect("/bin/zsh"),
    binaryPath: "/opt/my tools/claude",
    sessionId: "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
    model: "claude-sonnet-4-5",
    initialPrompt: prompt,
  });
  const binary = `'/opt/my tools/claude' `;
  expect(command !== null && command.startsWith(binary) && command.endsWith("\r")).toBe(true);
  const words = NodeChildProcess.execFileSync(
    "/bin/sh",
    ["-c", `printf '%s\\0' ${command?.slice(binary.length, -1)}`],
    { encoding: "utf8" },
  );
  expect(words.split("\0").slice(0, -1)).toEqual([
    "--session-id",
    "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
    "--model",
    "claude-sonnet-4-5",
    "--",
    prompt,
  ]);
  expect(
    cliLaunchCommand({
      dialect: cliShellDialect("C:\\Program Files\\PowerShell\\7\\pwsh.exe"),
      binaryPath: "C:\\Tools\\claude.exe",
      sessionId: "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
      initialPrompt: "it's ‘done’ ‚so‛",
    }),
  ).toBe(
    "& 'C:\\Tools\\claude.exe' --session-id 9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f 'it''s ‘‘done’’ ‚‚so‛‛'\r",
  );
  expect(
    cliLaunchCommand({
      dialect: cliShellDialect("/usr/local/bin/fish"),
      binaryPath: "claude",
      sessionId: "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
      initialPrompt: "look at C:\\temp\\ it's",
    }),
  ).toBe(
    "claude --session-id 9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f 'look at C:\\\\temp\\\\ it\\'s'\r",
  );
  expect(
    cliLaunchCommand({
      dialect: cliShellDialect("C:\\Windows\\System32\\cmd.exe"),
      binaryPath: "claude",
      sessionId: "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
      initialPrompt: "hello there",
    }),
  ).toBeNull();
});
