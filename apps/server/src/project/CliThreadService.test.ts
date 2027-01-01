/* oxlint-disable effecttsgo/node-builtin-import -- parses the launch line with a real /bin/sh. */
import * as NodeChildProcess from "node:child_process";

import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { expect, it } from "@effect/vitest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as TestClock from "effect/testing/TestClock";

import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as AgentSessionImporter from "./AgentSessionImporter.ts";
import * as AgentSessionScanner from "./AgentSessionScanner.ts";
import * as CliThreadService from "./CliThreadService.ts";
import { cliLaunchCommand, cliShellDialect } from "./CliThreadService.ts";
import * as ProjectService from "./ProjectService.ts";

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
      dialect: cliShellDialect("/bin/bash"),
      binaryPath: "claude",
      sessionId: "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
      resume: true,
      model: "claude-sonnet-4-5",
    }),
  ).toBe("claude --resume 9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f --model claude-sonnet-4-5\r");
  expect(
    cliLaunchCommand({
      dialect: cliShellDialect("C:\\Windows\\System32\\cmd.exe"),
      binaryPath: "claude",
      sessionId: "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
      initialPrompt: "hello there",
    }),
  ).toBeNull();
});

it.effect("types the CLI command once per start, and only while the CLI is not running", () => {
  const sessionId = "9c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";
  const threadId = ThreadId.make(`import:claudeAgent:${sessionId}`);
  const writes: string[] = [];
  let terminal: { pid: number; hasRunningSubprocess: boolean; status?: string } | undefined;
  let transcript = Option.none<string>();
  let shellsDyingAtStart = 0;
  const layer = CliThreadService.layer.pipe(
    Layer.provide([
      Layer.mock(Orchestrator.OrchestratorV2)({
        getThreadRecords: () =>
          Effect.succeed({
            thread: {
              projectId: "project-1",
              providerInstanceId: "claudeAgent",
              worktreePath: null,
              deletedAt: null,
              cliSession: { terminalId: "cli" },
              modelSelection: { instanceId: "claudeAgent", model: "claude-sonnet-4-5" },
            },
            providerThreads: [
              {
                appThreadId: threadId,
                nativeThreadRef: { driver: "claudeAgent", nativeId: sessionId },
              },
            ],
            runs: [],
          } as never),
      }),
      Layer.mock(ProjectService.ProjectService)({
        getById: () => Effect.succeedSome({ workspaceRoot: "/repo" } as never),
      }),
      Layer.mock(ServerSettings.ServerSettingsService)({
        getSettings: Effect.succeed({ providerInstances: {} } as never),
      }),
      Layer.mock(TerminalManager.TerminalManager)({
        listMetadata: Effect.sync(() =>
          terminal === undefined
            ? []
            : [{ threadId, terminalId: "cli", status: "running", ...terminal } as never],
        ),
        hasActiveSubprocess: () => Effect.sync(() => terminal?.hasRunningSubprocess === true),
        // Opening is async in the real manager, which lets a concurrent resume run meanwhile.
        open: () =>
          Effect.yieldNow.pipe(
            Effect.andThen(
              Effect.sync(() => {
                if (shellsDyingAtStart > 0) {
                  shellsDyingAtStart -= 1;
                  terminal = { pid: 7, hasRunningSubprocess: false, status: "exited" };
                  return { pid: 7 } as never;
                }
                if (terminal?.status === "exited") terminal = undefined;
                terminal ??= { pid: 42, hasRunningSubprocess: false };
                return { pid: terminal.pid } as never;
              }),
            ),
          ),
        getShell: () => Effect.succeed("/bin/zsh"),
        write: (input) => Effect.sync(() => void writes.push(input.data)),
      }),
      Layer.mock(AgentSessionScanner.AgentSessionScanner)({
        probeClaudeSession: () => Effect.sync(() => transcript),
      }),
      Layer.mock(AgentSessionImporter.AgentSessionImporter)({
        createCliThread: () => Effect.void as never,
      }),
      Layer.mock(SecureRandom.SecureRandom)({
        uuidV4: () => Effect.succeed(sessionId),
      } as never),
    ]),
  );
  // Each start waits out the shell's startup window on the test clock.
  const settled = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.gen(function* () {
      const fiber = yield* Effect.forkChild(effect);
      for (let step = 0; step < 12; step += 1) yield* TestClock.adjust("250 millis");
      return yield* Fiber.join(fiber);
    });
  const resumeTwice = (service: CliThreadService.CliThreadService["Service"]) =>
    settled(
      Effect.all([service.resume({ threadId }), service.resume({ threadId })], {
        concurrency: "unbounded",
      }),
    ).pipe(Effect.map((results) => results.map((result) => result.resumed).toSorted()));
  return Effect.gen(function* () {
    const service = yield* CliThreadService.CliThreadService;
    yield* settled(
      service.launch({
        projectId: "project-1" as never,
        providerInstanceId: "claudeAgent" as never,
      }),
    );
    // The thread opens before the shell shows the launched CLI as its subprocess.
    expect(yield* resumeTwice(service)).toEqual([false, false]);
    expect(writes).toEqual([`claude --session-id ${sessionId}\r`]);

    terminal = { pid: 42, hasRunningSubprocess: true };
    expect((yield* settled(service.resume({ threadId }))).resumed).toBe(false);

    // A session that never got a message has no transcript to resume.
    terminal = { pid: 42, hasRunningSubprocess: false };
    expect(yield* resumeTwice(service)).toEqual([false, true]);
    expect(writes.at(-1)).toBe(`claude --session-id ${sessionId} --model claude-sonnet-4-5\r`);

    terminal = { pid: 42, hasRunningSubprocess: true };
    yield* settled(service.resume({ threadId }));
    terminal = { pid: 42, hasRunningSubprocess: false };
    transcript = Option.some("v1");
    expect((yield* settled(service.resume({ threadId }))).resumed).toBe(true);
    expect(writes.at(-1)).toBe(`claude --resume ${sessionId} --model claude-sonnet-4-5\r`);
    expect(writes).toHaveLength(3);

    // A shell that exits as it starts is started once more and typed into again.
    terminal = { pid: 42, hasRunningSubprocess: true };
    yield* settled(service.resume({ threadId }));
    terminal = undefined;
    shellsDyingAtStart = 1;
    expect((yield* settled(service.resume({ threadId }))).resumed).toBe(true);
    expect(writes.slice(3)).toEqual([
      `claude --resume ${sessionId} --model claude-sonnet-4-5\r`,
      `claude --resume ${sessionId} --model claude-sonnet-4-5\r`,
    ]);
  }).pipe(Effect.provide(layer));
});
