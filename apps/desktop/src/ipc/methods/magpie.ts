import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import * as DesktopEnvironment from "../../app/DesktopEnvironment.ts";
import * as IpcChannels from "../channels.ts";
import * as DesktopIpc from "../DesktopIpc.ts";

const MAGPIE_BUNDLE_ID = "com.yetone.magpie";

// Magpie has no link to a page, and a menu-bar app ignores a plain reopen. A running
// Magpie shows its window when a second instance hands over to it, but only one we start
// directly: one started through LaunchServices (`open -n`) hands over and shows nothing.
// The scope kills what it spawned, so a Magpie that is not running goes through `open`.
export const openMagpie = DesktopIpc.makeIpcMethod({
  channel: IpcChannels.OPEN_MAGPIE_CHANNEL,
  payload: Schema.Undefined,
  result: Schema.Boolean,
  handler: Effect.fn("desktop.ipc.magpie.open")(
    function* () {
      const environment = yield* DesktopEnvironment.DesktopEnvironment;
      if (environment.platform !== "darwin") return false;
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const runningBundle = /"LSBundlePath"="(.+)"/.exec(
        yield* spawner.string(
          ChildProcess.make(
            "lsappinfo",
            ["info", "-only", "bundlepath", "-app", MAGPIE_BUNDLE_ID],
            {
              stdin: "ignore",
              stderr: "ignore",
            },
          ),
        ),
      )?.[1];
      const [command, args] = runningBundle
        ? [`${runningBundle}/Contents/MacOS/magpie`, []]
        : ["open", ["-b", MAGPIE_BUNDLE_ID]];
      return yield* Effect.scoped(
        Effect.gen(function* () {
          const handle = yield* spawner.spawn(
            ChildProcess.make(command, args, {
              stdin: "ignore",
              stdout: "ignore",
              stderr: "ignore",
              forceKillAfter: "1 second",
            }),
          );
          return (yield* handle.exitCode.pipe(Effect.timeout("10 seconds"))) === 0;
        }),
      );
    },
    Effect.orElseSucceed(() => false),
  ),
});
