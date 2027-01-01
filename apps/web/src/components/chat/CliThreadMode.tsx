import { AuthOrchestrationOperateScope, AuthTerminalOperateScope } from "@t3tools/contracts/auth";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { CLI_THREAD_INITIAL_PROMPT_MAX_LENGTH } from "@t3tools/contracts/cliThread";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { msg, T, useGT, useMessages } from "gt-react";
import { MessageSquareIcon, SquareTerminalIcon } from "lucide-react";
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";

import type { ComposerHandleRef } from "../../composerHandleContext";
import {
  type DraftId,
  type DraftThreadMode,
  useComposerDraftStore,
} from "../../composerDraftStore";
import { cliThreadLaunch, cliThreadResume } from "../../state/cliThreads";
import { useEnvironmentScope } from "../../state/session";
import { useKnownTerminalSessions } from "../../state/terminalSessions";
import { useAtomCommand } from "../../state/use-atom-command";
import { focusTerminal } from "../../lib/terminalFocus";
import { selectThreadTerminalUiState, useTerminalUiStateStore } from "../../terminalUiStateStore";
import { ComposerContextLabel } from "../ComposerContextLabel";
import { Button } from "../ui/button";
import { Select, SelectGroup, SelectItem, SelectPopup, SelectValue } from "../ui/select";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { toastManager } from "../ui/toast";
import { ComposerSelectControl } from "./ComposerControl";
import { useComposerMenuProps } from "./composerEventScope";

/** Why the draft cannot start in CLI mode, or null when it can. */
export function useCliThreadModeBlockReason(input: {
  readonly environmentId: EnvironmentId;
  readonly driverKind: ProviderDriverKind | null;
  readonly multipleModels: boolean;
  readonly worktree: boolean;
}): string | null {
  const gt = useGT();
  const canOperateThread = useEnvironmentScope(input.environmentId, AuthOrchestrationOperateScope);
  const canOperateTerminal = useEnvironmentScope(input.environmentId, AuthTerminalOperateScope);
  if (!canOperateThread || !canOperateTerminal) {
    return gt`This connection cannot start a CLI session.`;
  }
  if (input.driverKind !== "claudeAgent") return gt`CLI mode is available for Claude only.`;
  if (input.multipleModels) return gt`CLI mode runs one model. Pick a single model first.`;
  if (input.worktree) return gt`CLI mode runs in the project folder. Pick Current checkout first.`;
  return null;
}

export function CliThreadModeSelector({
  mode,
  cliBlockReason,
  launching,
  onModeChange,
  onLaunch,
}: {
  mode: DraftThreadMode;
  cliBlockReason: string | null;
  launching: boolean;
  onModeChange: (mode: DraftThreadMode) => void;
  onLaunch: () => void;
}) {
  const gt = useGT();
  const composerFloatingLayerProps = useComposerMenuProps();
  const chatLabel = gt({ context: "thread mode: talk to the agent in this view" })`Chat`;
  const cliLabel = gt({ context: "thread mode: run the agent's command-line app" })`CLI`;
  return (
    <>
      <Select
        modal={false}
        value={mode}
        onValueChange={(value: string | null) => {
          if (value === "chat" || value === "cli") onModeChange(value);
        }}
        items={[
          { value: "chat", label: chatLabel },
          { value: "cli", label: cliLabel },
        ]}
      >
        <SharedTooltipTrigger
          render={
            <ComposerSelectControl
              size="xs"
              className="min-w-0 shrink"
              aria-label={gt`Thread mode`}
              data-composer-context-control
            />
          }
          label={
            mode === "cli"
              ? gt`Runs Claude CLI in this thread's terminal`
              : gt`Chat with the agent in this thread`
          }
        >
          {mode === "cli" ? (
            <SquareTerminalIcon className="size-3" />
          ) : (
            <MessageSquareIcon className="size-3" />
          )}
          <ComposerContextLabel>
            <SelectValue />
          </ComposerContextLabel>
        </SharedTooltipTrigger>
        <SelectPopup alignItemWithTrigger={false} {...composerFloatingLayerProps}>
          <SelectGroup>
            <SelectItem value="chat">
              <span className="inline-flex items-center gap-1.5">
                <MessageSquareIcon className="size-3" />
                {chatLabel}
              </span>
            </SelectItem>
            <SelectItem value="cli" disabled={cliBlockReason !== null}>
              <span className="flex min-w-0 flex-col">
                <span className="inline-flex items-center gap-1.5">
                  <SquareTerminalIcon className="size-3" />
                  {cliLabel}
                </span>
                {cliBlockReason ? (
                  <span className="text-muted-foreground text-xs">{cliBlockReason}</span>
                ) : null}
              </span>
            </SelectItem>
          </SelectGroup>
        </SelectPopup>
      </Select>
      {mode === "cli" ? (
        <Button size="xs" variant="outline" disabled={launching} onClick={onLaunch}>
          <SquareTerminalIcon />
          {launching ? <T>Starting Claude CLI…</T> : <T>Start Claude CLI</T>}
        </Button>
      ) : null}
    </>
  );
}

/** Starts the draft as a CLI thread: the server creates the thread and runs Claude in its terminal. */
export function useCliThreadLaunch(input: {
  readonly environmentId: EnvironmentId;
  readonly draftId: DraftId | null;
  readonly composerRef: ComposerHandleRef;
}) {
  const m = useMessages();
  const launchCliThread = useAtomCommand(cliThreadLaunch);
  const [launching, setLaunching] = useState(false);
  const launch = async () => {
    const { environmentId, draftId } = input;
    const draftThread = draftId
      ? useComposerDraftStore.getState().getDraftSession(draftId)
      : undefined;
    const sendContext = input.composerRef.current?.getSendContext();
    if (launching || !draftId || !draftThread || !sendContext) return;
    if (
      sendContext.images.length > 0 ||
      sendContext.files.length > 0 ||
      sendContext.terminalContexts.length > 0 ||
      sendContext.previewAnnotations.length > 0 ||
      sendContext.reviewComments.length > 0 ||
      sendContext.threadContexts.length > 0 ||
      sendContext.environmentContexts.length > 0
    ) {
      toastManager.add({
        type: "warning",
        title: m(msg("Claude CLI takes text only")),
        description: m(msg("Remove the attachments and context, or switch to Chat.")),
      });
      return;
    }
    const prompt = sendContext.prompt.trim();
    if (prompt.length > CLI_THREAD_INITIAL_PROMPT_MAX_LENGTH) {
      toastManager.add({
        type: "warning",
        title: m(msg("This prompt is too long for Claude CLI")),
        description: m(msg("Shorten it, or start the CLI and paste it there.")),
      });
      return;
    }
    const selection = sendContext.selectedModelSelection;
    setLaunching(true);
    const result = await launchCliThread({
      environmentId,
      input: {
        projectId: draftThread.projectId,
        providerInstanceId: selection.instanceId,
        ...(selection.model.trim()
          ? {
              model: selection.model.trim(),
              ...(selection.options === undefined ? {} : { modelOptions: selection.options }),
            }
          : {}),
        ...(prompt ? { initialPrompt: prompt } : {}),
      },
    });
    setLaunching(false);
    if (result._tag !== "Success") {
      const error = squashAtomCommandFailure(result);
      toastManager.add({
        type: "error",
        title: m(msg("Couldn't start Claude CLI")),
        description: error instanceof Error ? error.message : m(msg("Try again.")),
      });
      return;
    }
    const threadRef = scopeThreadRef(environmentId, result.value.threadId);
    useTerminalUiStateStore
      .getState()
      .ensureTerminal(threadRef, result.value.terminalId, { open: true });
    // Finalizing records the redirect the draft route follows to the new thread.
    const draftStore = useComposerDraftStore.getState();
    // Finalizing carries the composer over to the thread, where the sent prompt must not return.
    draftStore.clearComposerContent(draftId);
    draftStore.markDraftThreadPromoting(draftId, threadRef);
    draftStore.finalizePromotedDraftThread(draftId);
  };
  return { launch, launching };
}

/** The chat column's timeline and composer, which a CLI thread's terminal replaces. */
export function ChatContentUnlessCliThread({
  cliThread,
  children,
}: {
  cliThread: boolean;
  children: ReactNode;
}) {
  return cliThread ? null : <div className="relative flex min-h-0 min-w-0 flex-1">{children}</div>;
}

/**
 * A CLI thread on screen: shows and focuses its CLI terminal and, once per visit, asks the
 * server to resume Claude there unless it is already running.
 */
export function useCliThreadOpen(input: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId | null;
  readonly cliTerminalId: string | null;
}) {
  const { environmentId, threadId, cliTerminalId } = input;
  const canResume = useCanResumeCliThread(environmentId);
  const resumeCliThread = useAtomCommand(cliThreadResume, { reportFailure: false });
  const visitRef = useRef<{ readonly threadKey: string; resumed: boolean } | null>(null);
  const openCliThread = useEffectEvent(
    (threadRef: ScopedThreadRef, terminalId: string, resume: boolean) => {
      const threadKey = scopedThreadKey(threadRef);
      if (visitRef.current?.threadKey !== threadKey) {
        visitRef.current = { threadKey, resumed: false };
        useTerminalUiStateStore.getState().ensureTerminal(threadRef, terminalId, { open: true });
        focusTerminal(threadRef, terminalId);
      }
      if (resume && !visitRef.current.resumed) {
        visitRef.current.resumed = true;
        void resumeCliThread({
          environmentId: threadRef.environmentId,
          input: { threadId: threadRef.threadId },
        });
      }
    },
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- shows the CLI terminal and resumes Claude in it once per visit, or once the operate grants arrive
  useEffect(() => {
    if (threadId === null || cliTerminalId === null) {
      visitRef.current = null;
      return;
    }
    openCliThread(scopeThreadRef(environmentId, threadId), cliTerminalId, canResume);
  }, [environmentId, threadId, cliTerminalId, canResume]);
}

function useCanResumeCliThread(environmentId: EnvironmentId): boolean {
  const canOperateThread = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const canOperateTerminal = useEnvironmentScope(environmentId, AuthTerminalOperateScope);
  return canOperateThread && canOperateTerminal;
}

/**
 * Offers to resume Claude once it has exited: over the whole pane when its shell is gone, and
 * beside the shell prompt when Claude quit back to it.
 */
export function CliThreadExitedNotice({
  threadRef,
  terminalId,
}: {
  threadRef: ScopedThreadRef;
  terminalId: string;
}) {
  const m = useMessages();
  const knownSessions = useKnownTerminalSessions({
    environmentId: threadRef.environmentId,
    threadId: threadRef.threadId,
  });
  const terminalShown = useTerminalUiStateStore((state) =>
    selectThreadTerminalUiState(state.terminalUiStateByThreadKey, threadRef).terminalIds.includes(
      terminalId,
    ),
  );
  const canResume = useCanResumeCliThread(threadRef.environmentId);
  const resumeCliThread = useAtomCommand(cliThreadResume, { reportFailure: false });
  const [resuming, setResuming] = useState(false);
  // Claude starts after its shell, so a shell without it is a quit only once Claude has run.
  const [claudeSeen, setClaudeSeen] = useState(false);
  const session = knownSessions?.find(
    (candidate) => candidate.target.terminalId === terminalId,
  )?.state;
  if (session?.hasRunningSubprocess === true && !claudeSeen) setClaudeSeen(true);
  const shellGone =
    session === undefined
      ? knownSessions !== null && !terminalShown
      : session.status === "exited" || session.status === "error" || session.status === "closed";
  const claudeQuit = session?.status === "running" && !session.hasRunningSubprocess && claudeSeen;
  if (!shellGone && !claudeQuit) return null;

  const resume = async () => {
    setResuming(true);
    setClaudeSeen(false);
    useTerminalUiStateStore.getState().ensureTerminal(threadRef, terminalId, { open: true });
    focusTerminal(threadRef, terminalId);
    const result = await resumeCliThread({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId },
    });
    setResuming(false);
    if (result._tag !== "Success") {
      const error = squashAtomCommandFailure(result);
      toastManager.add({
        type: "error",
        title: m(msg("Couldn't resume Claude CLI")),
        description: error instanceof Error ? error.message : m(msg("Try again.")),
      });
    }
  };
  const resumeButton = canResume ? (
    <Button size="sm" disabled={resuming} onClick={() => void resume()}>
      <SquareTerminalIcon />
      <T>Resume session</T>
    </Button>
  ) : null;
  if (!shellGone) {
    return (
      <div className="absolute right-3 bottom-3 z-30 flex items-center gap-3 rounded-md border bg-background py-1.5 pr-1.5 pl-3 text-sm text-muted-foreground shadow-xs">
        <T>Claude CLI exited</T>
        {resumeButton}
      </div>
    );
  }
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background px-4 text-center text-sm text-muted-foreground">
      <p>
        <T>Claude CLI exited</T>
      </p>
      {resumeButton}
    </div>
  );
}
