import type { ScopedProjectRef } from "@t3tools/contracts/environment";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { runAtomCommand, squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { AnyRouter } from "@tanstack/react-router";
import { getMessages, msg } from "gt-react";

import { toastManager } from "~/components/ui/toast";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { cliThreadLaunch } from "../state/cliThreads";
import { useTerminalUiStateStore } from "../terminalUiStateStore";
import { buildThreadRouteParams } from "../threadRoutes";

/** Starts Claude CLI in a new thread of `project`, then opens that thread. */
export async function launchCliThreadIn(
  router: AnyRouter,
  project: ScopedProjectRef,
  modelSelection: ModelSelection,
): Promise<void> {
  const model = modelSelection.model.trim();
  const result = await runAtomCommand(
    appAtomRegistry,
    cliThreadLaunch,
    {
      environmentId: project.environmentId,
      input: {
        projectId: project.projectId,
        providerInstanceId: modelSelection.instanceId,
        ...(model
          ? {
              model,
              ...(modelSelection.options === undefined
                ? {}
                : { modelOptions: modelSelection.options }),
            }
          : {}),
      },
    },
    { reportFailure: false },
  );
  if (result._tag !== "Success") {
    const error = squashAtomCommandFailure(result);
    const m = await getMessages();
    toastManager.add({
      type: "error",
      title: m(msg("Couldn't start Claude CLI")),
      description: error instanceof Error ? error.message : m(msg("Try again.")),
    });
    return;
  }
  const threadRef = scopeThreadRef(project.environmentId, result.value.threadId);
  useTerminalUiStateStore
    .getState()
    .ensureTerminal(threadRef, result.value.terminalId, { open: true });
  await router.navigate({
    to: "/$environmentId/$threadId",
    params: buildThreadRouteParams(threadRef),
  });
}
