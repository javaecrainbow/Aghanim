import {
  CLI_THREAD_TERMINAL_ID,
  ClaudeSettings,
  CliThreadNotFoundError,
  CliThreadOperationError,
  CliThreadProjectNotFoundError,
  CliThreadProviderUnsupportedError,
  type CliThreadLaunchInput,
  type CliThreadLaunchResult,
  type CliThreadSyncInput,
  type CliThreadSyncResult,
  type ModelSelection,
  ProviderDriverKind,
  type ProviderInstanceConfig,
  type TerminalError,
  type ThreadId,
} from "@t3tools/contracts";
import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { compileClaudeModelSelection } from "../claudeModelOptions.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import {
  BUNDLED_CLAUDE_MODEL_CATALOG,
  scopeClaudeModelCatalog,
} from "../provider/ClaudeModelCatalog.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as AgentSessionImporter from "./AgentSessionImporter.ts";
import * as AgentSessionScanner from "./AgentSessionScanner.ts";
import * as ProjectService from "./ProjectService.ts";

const PLACEHOLDER_TITLE = "Claude CLI";
const POLL_INTERVAL = "1 second";
// Only a search finds a transcript outside its cwd's folder, and it lists every project folder.
const SEARCH_EVERY_POLLS = 10;
const STARTUP_POLLS = 120;

const decodeClaudeSettings = Schema.decodeUnknownOption(ClaudeSettings);
const isProjectionStoreThreadNotFoundError = Schema.is(
  ProjectionStore.ProjectionStoreThreadNotFoundError,
);

export type CliShellDialect = "posix" | "fish" | "powershell";

/** How the terminal's shell quotes a word, or null for a shell this cannot quote for. */
export function cliShellDialect(shell: string): CliShellDialect | null {
  const name = (shell.split(/[/\\]/).at(-1) ?? shell)
    .toLowerCase()
    .replace(/\.exe$/, "")
    .replace(/^-/, "");
  if (name === "fish") return "fish";
  if (name === "pwsh" || name === "powershell") return "powershell";
  // cmd has no quoting for user text, nu none with a quote inside, csh expands `!` inside quotes.
  if (name === "cmd" || name === "nu" || name === "csh" || name === "tcsh") return null;
  return "posix";
}

const SHELL_SAFE_WORD = /^[\w./:-]+$/;
const quoteShellWord = (value: string, dialect: CliShellDialect | null): string | null => {
  if (SHELL_SAFE_WORD.test(value)) return value;
  switch (dialect) {
    case "posix":
      return `'${value.replaceAll("'", `'\\''`)}'`;
    // Fish reads \\ and \' as escapes inside single quotes.
    case "fish":
      return `'${value.replace(/[\\']/g, "\\$&")}'`;
    // PowerShell also closes a single-quoted string on each of its four curly single quotes.
    case "powershell":
      return `'${value.replace(/['\u2018-\u201b]/g, "$&$&")}'`;
    case null:
      return null;
  }
};

/**
 * The line typed into the thread's shell, or null when the shell cannot take it. It carries
 * user text, so it quotes each word that needs it.
 */
export function cliLaunchCommand(input: {
  readonly dialect: CliShellDialect | null;
  readonly binaryPath: string;
  readonly sessionId: string;
  readonly model?: string | undefined;
  readonly initialPrompt?: string | undefined;
}): string | null {
  // Typed into an interactive shell, where a tab completes and other controls edit the line.
  const prompt = (input.initialPrompt ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .trim();
  const words = [
    input.binaryPath,
    "--session-id",
    input.sessionId,
    ...(input.model === undefined ? [] : ["--model", input.model]),
    // A prompt that starts with a dash would otherwise parse as an option.
    ...(prompt === "" ? [] : prompt.startsWith("-") ? ["--", prompt] : [prompt]),
  ].map((word) => quoteShellWord(word, input.dialect));
  if (!words.every((word): word is string => word !== null)) return null;
  const [binary, ...args] = words;
  // PowerShell reads a quoted first word as a string, not a command.
  const command =
    input.dialect === "powershell" && binary !== input.binaryPath ? `& ${binary}` : binary;
  return `${[command, ...args].join(" ")}\r`;
}

export class CliThreadService extends Context.Service<
  CliThreadService,
  {
    /** Creates a thread bound to a new Claude session and starts the CLI on it in the thread's terminal. */
    readonly launch: (
      input: CliThreadLaunchInput,
    ) => Effect.Effect<
      CliThreadLaunchResult,
      | CliThreadProjectNotFoundError
      | CliThreadProviderUnsupportedError
      | CliThreadOperationError
      | TerminalError
    >;
    /** Copies the session's transcript into the thread while the thread holds no chat runs. */
    readonly sync: (
      input: CliThreadSyncInput,
    ) => Effect.Effect<CliThreadSyncResult, CliThreadNotFoundError | CliThreadOperationError>;
  }
>()("t3/project/CliThreadService") {}

const make = Effect.gen(function* () {
  const projects = yield* ProjectService.ProjectService;
  const serverSettings = yield* ServerSettings.ServerSettingsService;
  const importer = yield* AgentSessionImporter.AgentSessionImporter;
  const scanner = yield* AgentSessionScanner.AgentSessionScanner;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const terminals = yield* TerminalManager.TerminalManager;
  const random = yield* SecureRandom.SecureRandom;
  const homeDir = yield* HostProcess.HomeDirectory;
  const watchers = yield* FiberMap.make<ThreadId>();

  const resolveCliThread = Effect.fn("CliThreadService.resolveCliThread")(function* (
    threadId: ThreadId,
  ) {
    const { thread, providerThreads, runs } = yield* orchestrator
      .getThreadRecords(threadId, ["providerThreads", "runs"])
      .pipe(
        Effect.mapError((cause) =>
          isProjectionStoreThreadNotFoundError(cause.cause)
            ? new CliThreadNotFoundError({ threadId })
            : new CliThreadOperationError({ operation: "sync-thread", cause }),
        ),
      );
    const sessionId = providerThreads.find(
      (candidate) =>
        candidate.appThreadId === threadId && candidate.nativeThreadRef?.driver === "claudeAgent",
    )?.nativeThreadRef?.nativeId;
    if (thread.cliSession === undefined || thread.deletedAt !== null || sessionId == null) {
      return yield* new CliThreadNotFoundError({ threadId });
    }
    const project = yield* projects
      .getById(thread.projectId)
      .pipe(
        Effect.mapError(
          (cause) => new CliThreadOperationError({ operation: "read-project", cause }),
        ),
      );
    const lookup: AgentSessionScanner.ClaudeSessionLookup = {
      providerInstanceId: thread.providerInstanceId,
      sessionId,
      cwd:
        thread.worktreePath ??
        Option.match(project, { onNone: () => "", onSome: (value) => value.workspaceRoot }),
    };
    return { lookup, hasRun: runs.length > 0 };
  });

  /** What the thread now holds of the transcript, or null once chat runs own the thread. */
  const syncThread = Effect.fn("CliThreadService.syncThread")(function* (threadId: ThreadId) {
    const { lookup, hasRun } = yield* resolveCliThread(threadId);
    if (hasRun) return null;
    const transcript = yield* scanner
      .readClaudeSession(lookup)
      .pipe(
        Effect.mapError(
          (cause) => new CliThreadOperationError({ operation: "sync-thread", cause }),
        ),
      );
    if (Option.isNone(transcript)) return { messageCount: 0, windowed: false };
    const { thread } = transcript.value;
    const current = yield* importer
      .syncImportedThread({ threadId, ...transcript.value, retitleFrom: PLACEHOLDER_TITLE })
      .pipe(
        Effect.mapError(
          (cause) => new CliThreadOperationError({ operation: "sync-thread", cause }),
        ),
      );
    // A concurrent sync of a newer read can leave the thread ahead of this one.
    if (!current && (yield* resolveCliThread(threadId)).hasRun) return null;
    return {
      messageCount: thread.messages.length,
      // Past the import's message cap each new message shifts every slot of the window.
      windowed: thread.omittedMessageCount > 0,
    };
  });

  /** "stop" once the thread is no longer mirrored; "failed" leaves the change to retry. */
  const syncForWatcher = (threadId: ThreadId) =>
    syncThread(threadId).pipe(
      Effect.map((synced) => synced ?? ("stop" as const)),
      Effect.catchTags({
        CliThreadNotFoundError: () => Effect.succeed("stop" as const),
        CliThreadOperationError: (cause) =>
          Effect.logWarning("Could not sync a CLI thread", { threadId, cause }).pipe(
            Effect.as("failed" as const),
          ),
      }),
    );

  const cliTerminal = (threadId: ThreadId) =>
    terminals.listMetadata.pipe(
      Effect.map((all) =>
        all.find(
          (terminal) =>
            terminal.threadId === threadId && terminal.terminalId === CLI_THREAD_TERMINAL_ID,
        ),
      ),
    );

  // Polls a stat of the transcript and reads it only when it changed, until the CLI exits or a
  // chat run takes the thread over. Untraced: it lives as long as the CLI, and each sync it runs
  // has its own span.
  const watch = Effect.fnUntraced(
    function* (threadId: ThreadId) {
      const { lookup } = yield* resolveCliThread(threadId);
      let lastVersion: string | undefined;
      let polls = 0;
      let cliSeen = false;
      let windowed = false;
      while (true) {
        yield* Effect.sleep(POLL_INTERVAL);
        polls += 1;
        const terminal = yield* cliTerminal(threadId);
        if (terminal === undefined || terminal.status === "exited" || terminal.status === "error") {
          break;
        }
        // The shell outlives the CLI, so the CLI exits when the shell's subprocess ends.
        if (terminal.hasRunningSubprocess) cliSeen = true;
        else if (cliSeen) break;
        const version = yield* scanner.probeClaudeSession(lookup).pipe(
          Effect.catchTags({
            AgentSessionScanError: (cause) =>
              Effect.logWarning("Could not check a CLI transcript", { threadId, cause }).pipe(
                Effect.as(undefined),
              ),
          }),
        );
        if (version === undefined) continue;
        if (Option.isNone(version)) {
          // A CLI that never started writes no transcript.
          if (!cliSeen && polls >= STARTUP_POLLS) return;
          if (polls % SEARCH_EVERY_POLLS !== 0) continue;
        } else if (version.value === lastVersion || windowed) {
          continue;
        }
        const synced = yield* syncForWatcher(threadId);
        if (synced === "stop") return;
        if (synced === "failed") continue;
        lastVersion = Option.getOrUndefined(version);
        windowed = synced.windowed;
      }
      yield* syncForWatcher(threadId);
    },
    (effect, threadId) =>
      effect.pipe(
        Effect.catchTags({
          CliThreadNotFoundError: () => Effect.void,
          CliThreadOperationError: (cause) =>
            Effect.logWarning("Stopped watching a CLI thread", { threadId, cause }),
        }),
        Effect.tapCause((cause) =>
          Effect.logWarning("CLI thread watcher ended", { threadId, cause }),
        ),
      ),
  );

  const startWatcher = (threadId: ThreadId) =>
    FiberMap.run(watchers, threadId, watch(threadId), { onlyIfMissing: true }).pipe(Effect.asVoid);

  const launch: CliThreadService["Service"]["launch"] = Effect.fn("CliThreadService.launch")(
    function* (input) {
      const project = yield* projects.getById(input.projectId).pipe(
        Effect.mapError(
          (cause) => new CliThreadOperationError({ operation: "read-project", cause }),
        ),
        Effect.flatMap(
          Option.match({
            onNone: () =>
              Effect.fail(new CliThreadProjectNotFoundError({ projectId: input.projectId })),
            onSome: Effect.succeed,
          }),
        ),
      );
      const settings = yield* serverSettings.getSettings.pipe(
        Effect.mapError(
          (cause) => new CliThreadOperationError({ operation: "read-settings", cause }),
        ),
      );
      const instance: ProviderInstanceConfig | undefined =
        settings.providerInstances[input.providerInstanceId] ??
        (input.providerInstanceId === "claudeAgent"
          ? { driver: ProviderDriverKind.make("claudeAgent") }
          : undefined);
      const config =
        instance?.driver === "claudeAgent"
          ? decodeClaudeSettings(instance.config ?? {})
          : Option.none();
      if (Option.isNone(config)) {
        return yield* new CliThreadProviderUnsupportedError({
          providerInstanceId: input.providerInstanceId,
        });
      }
      const modelSelection: ModelSelection | undefined =
        input.model === undefined
          ? undefined
          : {
              instanceId: input.providerInstanceId,
              model: input.model,
              ...(input.modelOptions === undefined ? {} : { options: input.modelOptions }),
            };
      const sessionId = yield* random.uuidV4();
      const threadId = AgentSessionImporter.importedThreadId(input.providerInstanceId, sessionId);
      const terminal = { threadId, terminalId: CLI_THREAD_TERMINAL_ID };
      yield* terminals.open(
        {
          ...terminal,
          cwd: project.workspaceRoot,
          providerInstanceId: input.providerInstanceId,
          stopOnSettle: false,
          ...(input.cols === undefined ? {} : { cols: input.cols }),
          ...(input.rows === undefined ? {} : { rows: input.rows }),
        },
        { closeOnInterrupt: true },
      );
      // The thread comes last, so a failed launch leaves no thread behind, only this terminal to close.
      yield* Effect.gen(function* () {
        const shell = yield* terminals.getShell(terminal);
        const command = cliLaunchCommand({
          dialect: cliShellDialect(shell),
          binaryPath: expandHomePath(config.value.binaryPath, homeDir),
          sessionId,
          model:
            modelSelection === undefined
              ? undefined
              : compileClaudeModelSelection(
                  modelSelection,
                  scopeClaudeModelCatalog(BUNDLED_CLAUDE_MODEL_CATALOG, config.value.customModels),
                ).apiModelId,
          initialPrompt: input.initialPrompt,
        });
        if (command === null) {
          return yield* new CliThreadOperationError({
            operation: "unsupported-shell",
            cause: shell,
          });
        }
        // The shell buffers input that arrives before it is ready.
        yield* terminals.write({ ...terminal, data: command });
        yield* importer
          .createCliThread({
            project,
            providerInstanceId: input.providerInstanceId,
            sessionId,
            modelSelection,
            title: PLACEHOLDER_TITLE,
            cliSession: { terminalId: CLI_THREAD_TERMINAL_ID },
          })
          .pipe(
            Effect.mapError(
              (cause) => new CliThreadOperationError({ operation: "create-thread", cause }),
            ),
          );
      }).pipe(Effect.onError(() => terminals.close(terminal).pipe(Effect.ignore)));
      yield* startWatcher(threadId);
      return { threadId, terminalId: CLI_THREAD_TERMINAL_ID };
    },
  );

  const sync: CliThreadService["Service"]["sync"] = Effect.fn("CliThreadService.sync")(
    function* (input) {
      const synced = yield* syncThread(input.threadId);
      if (synced !== null) {
        const terminal = yield* cliTerminal(input.threadId);
        // A server restart drops the watcher of a CLI that kept running.
        if (terminal?.status === "running" && terminal.hasRunningSubprocess) {
          yield* startWatcher(input.threadId);
        }
      }
      return { messageCount: synced?.messageCount ?? 0 };
    },
  );

  return CliThreadService.of({ launch, sync });
});

export const layer = Layer.effect(CliThreadService, make);
