import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as DesktopEnvironment from "../../app/DesktopEnvironment.ts";
import { openMagpie } from "./magpie.ts";

const fakeSpawner = (options: { readonly lsappinfo: string; readonly exitCode: number }) => {
  const calls: Array<{ command: string; args: ReadonlyArray<string> }> = [];
  const spawner = ChildProcessSpawner.make((command) =>
    Effect.sync(() => {
      const { command: name, args } = command as unknown as {
        readonly command: string;
        readonly args: ReadonlyArray<string>;
      };
      calls.push({ command: name, args });
      const stdout =
        name === "lsappinfo"
          ? Stream.make(new TextEncoder().encode(options.lsappinfo))
          : Stream.empty;
      const exitCode = ChildProcessSpawner.ExitCode(name === "lsappinfo" ? 0 : options.exitCode);
      return ChildProcessSpawner.makeHandle({
        pid: ChildProcessSpawner.ProcessId(1),
        exitCode: Effect.succeed(exitCode),
        exitStatus: Effect.succeed({ _tag: "Exited", code: exitCode }),
        isRunning: Effect.succeed(false),
        kill: () => Effect.void,
        unref: Effect.succeed(Effect.void),
        stdin: Sink.drain,
        stdout,
        stderr: Stream.empty,
        all: stdout,
        getInputFd: () => Sink.drain,
        getOutputFd: () => Stream.empty,
      });
    }),
  );
  return { calls, spawner };
};

const run = (
  platform: NodeJS.Platform,
  options: { readonly lsappinfo: string; readonly exitCode: number },
) => {
  const { calls, spawner } = fakeSpawner(options);
  return openMagpie.handler(undefined).pipe(
    Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
    Effect.provideService(DesktopEnvironment.DesktopEnvironment, {
      platform,
    } as unknown as DesktopEnvironment.DesktopEnvironment["Service"]),
    Effect.map((opened) => ({ opened, calls: calls.slice(1) })),
  );
};

describe("openMagpie", () => {
  it.effect("starts a second instance directly when Magpie is running", () =>
    Effect.gen(function* () {
      const { opened, calls } = yield* run("darwin", {
        lsappinfo: '"LSBundlePath"="/Applications/magpie.app"\n',
        exitCode: 0,
      });
      assert.isTrue(opened);
      assert.deepStrictEqual(calls, [
        { command: "/Applications/magpie.app/Contents/MacOS/magpie", args: [] },
      ]);
    }),
  );

  it.effect("launches Magpie through LaunchServices when it is not running", () =>
    Effect.gen(function* () {
      const { opened, calls } = yield* run("darwin", { lsappinfo: "", exitCode: 0 });
      assert.isTrue(opened);
      assert.deepStrictEqual(calls, [{ command: "open", args: ["-b", "com.yetone.magpie"] }]);
    }),
  );

  it.effect("reports false when Magpie is not installed", () =>
    Effect.gen(function* () {
      const { opened } = yield* run("darwin", { lsappinfo: "", exitCode: 1 });
      assert.isFalse(opened);
    }),
  );

  it.effect("does nothing outside macOS", () =>
    Effect.gen(function* () {
      const { opened, calls } = yield* run("win32", { lsappinfo: "", exitCode: 0 });
      assert.isFalse(opened);
      assert.deepStrictEqual(calls, []);
    }),
  );
});
