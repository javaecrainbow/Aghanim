import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import * as DesktopEnvironment from "../../app/DesktopEnvironment.ts";
import * as IpcChannels from "../channels.ts";
import * as DesktopIpc from "../DesktopIpc.ts";

const MAGPIE_BUNDLE_ID = "com.yetone.magpie";

// Magpie has no link to a page, and a menu-bar app ignores a plain reopen. A second
// instance (-n) hands over to the running one, which shows its window, then exits.
export const openMagpie = DesktopIpc.makeIpcMethod({
  channel: IpcChannels.OPEN_MAGPIE_CHANNEL,
  payload: Schema.Undefined,
  result: Schema.Boolean,
  handler: Effect.fn("desktop.ipc.magpie.open")(function* () {
    const environment = yield* DesktopEnvironment.DesktopEnvironment;
    if (environment.platform !== "darwin") return false;
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    return yield* Effect.scoped(
      Effect.gen(function* () {
        const handle = yield* spawner.spawn(
          ChildProcess.make("open", ["-n", "-b", MAGPIE_BUNDLE_ID], {
            stdin: "ignore",
            stdout: "ignore",
            stderr: "ignore",
            forceKillAfter: "1 second",
          }),
        );
        return (yield* handle.exitCode.pipe(Effect.timeout("10 seconds"))) === 0;
      }),
    ).pipe(Effect.orElseSucceed(() => false));
  }),
});
