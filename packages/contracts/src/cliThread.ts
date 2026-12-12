import * as Schema from "effect/Schema";
import { ProjectId, ThreadId, TrimmedNonEmptyString } from "./baseSchemas.ts";
import { ProviderOptionSelections } from "./model.ts";
import { ProviderInstanceId } from "./providerInstance.ts";
import { TerminalOpenInput } from "./terminal.ts";

export const CLI_THREAD_TERMINAL_ID = "cli";
/** Quoting can grow the prompt fourfold, and the launch command must fit one terminal write. */
export const CLI_THREAD_INITIAL_PROMPT_MAX_LENGTH = 8_000;

export const CliThreadLaunchInput = Schema.Struct({
  projectId: ProjectId,
  providerInstanceId: ProviderInstanceId,
  model: Schema.optional(TrimmedNonEmptyString),
  modelOptions: Schema.optional(ProviderOptionSelections),
  initialPrompt: Schema.optional(
    Schema.String.check(Schema.isMaxLength(CLI_THREAD_INITIAL_PROMPT_MAX_LENGTH)),
  ),
  cols: TerminalOpenInput.fields.cols,
  rows: TerminalOpenInput.fields.rows,
});
export type CliThreadLaunchInput = typeof CliThreadLaunchInput.Type;

export const CliThreadLaunchResult = Schema.Struct({
  threadId: ThreadId,
  terminalId: TrimmedNonEmptyString,
});
export type CliThreadLaunchResult = typeof CliThreadLaunchResult.Type;

export const CliThreadResumeInput = Schema.Struct({
  threadId: ThreadId,
  cols: TerminalOpenInput.fields.cols,
  rows: TerminalOpenInput.fields.rows,
});
export type CliThreadResumeInput = typeof CliThreadResumeInput.Type;

export const CliThreadResumeResult = Schema.Struct({
  terminalId: TrimmedNonEmptyString,
  /** False when the CLI was already running, so nothing was typed. */
  resumed: Schema.Boolean,
});
export type CliThreadResumeResult = typeof CliThreadResumeResult.Type;

export class CliThreadProjectNotFoundError extends Schema.TaggedError<CliThreadProjectNotFoundError>()(
  "CliThreadProjectNotFoundError",
  { projectId: ProjectId },
) {
  override get message(): string {
    return `Project '${this.projectId}' does not exist.`;
  }
}

export class CliThreadProviderUnsupportedError extends Schema.TaggedError<CliThreadProviderUnsupportedError>()(
  "CliThreadProviderUnsupportedError",
  { providerInstanceId: ProviderInstanceId },
) {
  override get message(): string {
    return `Provider '${this.providerInstanceId}' cannot run in CLI mode. Only Claude can.`;
  }
}

export class CliThreadNotFoundError extends Schema.TaggedError<CliThreadNotFoundError>()(
  "CliThreadNotFoundError",
  { threadId: ThreadId },
) {
  override get message(): string {
    return `Thread '${this.threadId}' is not a CLI thread.`;
  }
}

export class CliThreadOperationError extends Schema.TaggedError<CliThreadOperationError>()(
  "CliThreadOperationError",
  {
    operation: Schema.Literals([
      "read-project",
      "read-settings",
      "create-thread",
      "sync-thread",
      "unsupported-shell",
    ]),
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `CLI thread operation '${this.operation}' failed.`;
  }
}
