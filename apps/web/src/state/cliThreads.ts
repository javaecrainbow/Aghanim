import { WS_METHODS } from "@t3tools/contracts";
import { createEnvironmentRpcCommand } from "@t3tools/client-runtime/state/runtime";

import { connectionAtomRuntime } from "../connection/runtime";

export const cliThreadLaunch = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:cli-thread:launch",
  tag: WS_METHODS.cliThreadLaunch,
});

export const cliThreadSync = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:cli-thread:sync",
  tag: WS_METHODS.cliThreadSync,
});
