import {
  AuthOrchestrationOperateScope,
  AuthTerminalOperateScope,
  AuthTerminalReadScope,
  CLI_THREAD_INITIAL_PROMPT_MAX_LENGTH,
  type EnvironmentId,
  type ProviderDriverKind,
  type ScopedThreadRef,
  type ThreadId,
} from "@t3tools/contracts";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { msg, T, useGT } from "gt-react";
import { MessageSquareIcon, SquareTerminalIcon } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";

import { m } from "~/i18n/messages";
import type { ComposerHandleRef } from "../../composerHandleContext";
import {
  type DraftId,
  type DraftThreadMode,
  useComposerDraftStore,
} from "../../composerDraftStore";
import { cliThreadLaunch, cliThreadSync } from "../../state/cliThreads";
import { useEnvironmentScope } from "../../state/session";
import { useKnownTerminalSessions } from "../../state/terminalSessions";
import { useAtomCommand } from "../../state/use-atom-command";
import { useTerminalUiStateStore } from "../../terminalUiStateStore";
import { ComposerContextLabel } from "../ComposerContextLabel";
import { Button } from "../ui/button";
import { Select, SelectGroup, SelectItem, SelectPopup, SelectValue } from "../ui/select";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { toastManager } from "../ui/toast";
import type { ComposerBannerStackItem } from "./ComposerBannerStack";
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

/**
 * A CLI thread on screen: re-syncs its transcript once per open, opens the drawer on its CLI
 * terminal while the CLI still owns the thread, and blocks chat while the CLI is running.
 */
export function useCliThreadSession(input: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId | null;
  readonly cliTerminalId: string | null;
  readonly cliOwnsThread: boolean;
  readonly runningTerminalIds: ReadonlyArray<string>;
}): { readonly blockReason: string | null; readonly bannerItem: ComposerBannerStackItem | null } {
  const { environmentId, cliTerminalId } = input;
  const gt = useGT();
  const cliThreadId = cliTerminalId === null ? null : input.threadId;
  const canOperateThread = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const canReadTerminal = useEnvironmentScope(environmentId, AuthTerminalReadScope);
  const knownSessions = useKnownTerminalSessions({ environmentId, threadId: cliThreadId });
  const cliTerminalKnown =
    cliTerminalId !== null &&
    (knownSessions?.some((session) => session.target.terminalId === cliTerminalId) ?? false);
  const syncCliThread = useAtomCommand(cliThreadSync, { reportFailure: false });

  const syncOnOpen = useEffectEvent((threadRef: ScopedThreadRef) => {
    if (canOperateThread) {
      void syncCliThread({
        environmentId: threadRef.environmentId,
        input: { threadId: threadRef.threadId },
      });
    }
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks the server to re-read the CLI transcript (and restart its watcher after a restart) once per thread open
  useEffect(() => {
    if (cliThreadId !== null) syncOnOpen(scopeThreadRef(environmentId, cliThreadId));
  }, [environmentId, cliThreadId]);

  const openCliDrawer = useEffectEvent((threadRef: ScopedThreadRef) => {
    if (!input.cliOwnsThread || !canReadTerminal || cliTerminalId === null) return;
    useTerminalUiStateStore.getState().ensureTerminal(threadRef, cliTerminalId, { open: true });
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- opens the drawer on the server's CLI terminal once it is listed, once per thread open, so closing it sticks
  useEffect(() => {
    if (cliThreadId !== null && cliTerminalKnown) {
      openCliDrawer(scopeThreadRef(environmentId, cliThreadId));
    }
  }, [environmentId, cliThreadId, cliTerminalKnown]);

  const cliRunning =
    input.cliOwnsThread &&
    cliTerminalId !== null &&
    input.runningTerminalIds.includes(cliTerminalId);
  if (!cliRunning) return { blockReason: null, bannerItem: null };
  const blockReason = gt`Claude CLI is running in the terminal. Exit it to continue the conversation here.`;
  return {
    blockReason,
    bannerItem: {
      id: "cli-session",
      variant: "info",
      icon: <SquareTerminalIcon />,
      title: blockReason,
    },
  };
}
