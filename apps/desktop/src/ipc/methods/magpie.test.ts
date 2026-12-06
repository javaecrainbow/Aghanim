import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as DesktopEnvironment from "../../app/DesktopEnvironment.ts";
import { openMagpie } from "./magpie.ts";

const fakeOpen = (exitCode: number) => {
  const calls: Array<{ command: string; args: ReadonlyArray<string> }> = [];
  const spawner = ChildProcessSpawner.make((command) =>
    Effect.sync(() => {
      const { command: name, args } = command as unknown as {
        readonly command: string;
        readonly args: ReadonlyArray<string>;
      };
      calls.push({ command: name, args });
      return ChildProcessSpawner.makeHandle({
        pid: ChildProcessSpawner.ProcessId(1),
        exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(exitCode)),
        exitStatus: Effect.succeed({ _tag: "Exited", code: ChildProcessSpawner.ExitCode(exitCode) }),
        isRunning: Effect.succeed(false),
        kill: () => Effect.void,
        unref: Effect.succeed(Effect.void),
        stdin: Sink.drain,
        stdout: Stream.empty,
        stderr: Stream.empty,
        all: Stream.empty,
        getInputFd: () => Sink.drain,
        getOutputFd: () => Stream.empty,
      });
    }),
  );
  return { calls, spawner };
};

const run = (platform: NodeJS.Platform, exitCode: number) => {
  const { calls, spawner } = fakeOpen(exitCode);
  return openMagpie.handler(undefined).pipe(
    Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
    Effect.provideService(DesktopEnvironment.DesktopEnvironment, {
      platform,
    } as unknown as DesktopEnvironment.DesktopEnvironment["Service"]),
    Effect.map((opened) => ({ opened, calls })),
  );
};

describe("openMagpie", () => {
  it.effect("asks LaunchServices for a second Magpie instance on macOS", () =>
    Effect.gen(function* () {
      const { opened, calls } = yield* run("darwin", 0);
      assert.isTrue(opened);
      assert.deepStrictEqual(calls, [
        { command: "open", args: ["-n", "-b", "com.yetone.magpie"] },
      ]);
    }),
  );

  it.effect("reports false when Magpie is not installed", () =>
    Effect.gen(function* () {
      const { opened } = yield* run("darwin", 1);
      assert.isFalse(opened);
    }),
  );

  it.effect("does nothing outside macOS", () =>
    Effect.gen(function* () {
      const { opened, calls } = yield* run("win32", 0);
      assert.isFalse(opened);
      assert.deepStrictEqual(calls, []);
    }),
  );
});
