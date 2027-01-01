import { WS_METHODS } from "@t3tools/contracts/rpc";
import { createEnvironmentRpcCommand } from "@t3tools/client-runtime/state/runtime";

import { connectionAtomRuntime } from "../connection/runtime";

export const cliThreadLaunch = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:cli-thread:launch",
  tag: WS_METHODS.cliThreadLaunch,
});

export const cliThreadResume = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:cli-thread:resume",
  tag: WS_METHODS.cliThreadResume,
});
