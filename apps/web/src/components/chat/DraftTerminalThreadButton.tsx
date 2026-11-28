import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ModelSelection, ProjectId, RuntimeMode } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { SquareTerminalIcon } from "lucide-react";
import { useState } from "react";
import { useUiText } from "~/i18n/useUiText";
import { newThreadId } from "~/lib/utils";
import { threadEnvironment } from "~/state/threads";
import { useAtomCommand } from "~/state/use-atom-command";
import { useTerminalUiStateStore } from "~/terminalUiStateStore";
import { buildThreadRouteParams } from "~/threadRoutes";
import { DEFAULT_INTERACTION_MODE } from "~/types";
import { Button } from "../ui/button";

interface DraftTerminalThreadButtonProps {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly modelSelection: ModelSelection;
  readonly runtimeMode: RuntimeMode;
  readonly branch: string | null;
  readonly worktreePath: string | null;
}

/** The new-thread page's way into a terminal thread: a shell in the draft's workspace, no chat. */
export function DraftTerminalThreadButton({
  environmentId,
  projectId,
  modelSelection,
  runtimeMode,
  branch,
  worktreePath,
}: DraftTerminalThreadButtonProps) {
  const uiText = useUiText();
  const navigate = useNavigate();
  const createThread = useAtomCommand(threadEnvironment.create);
  const [creating, setCreating] = useState(false);

  const openTerminalThread = async () => {
    if (creating) return;
    setCreating(true);
    // A fresh id leaves the draft as it is, so its text is still there for a chat thread.
    const threadId = newThreadId();
    const result = await createThread({
      environmentId,
      input: {
        threadId,
        projectId,
        title: uiText("Terminal"),
        modelSelection,
        runtimeMode,
        interactionMode: DEFAULT_INTERACTION_MODE,
        branch,
        worktreePath,
        kind: "terminal",
      },
    });
    setCreating(false);
    if (result._tag === "Failure") return;
    const threadRef = scopeThreadRef(environmentId, threadId);
    useTerminalUiStateStore.getState().setTerminalOpen(threadRef, true);
    await navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(threadRef) });
  };

  return (
    <Button
      variant="ghost-muted"
      size="sm"
      disabled={creating}
      onClick={() => void openTerminalThread()}
    >
      <SquareTerminalIcon />
      {uiText("New terminal thread")}
    </Button>
  );
}
