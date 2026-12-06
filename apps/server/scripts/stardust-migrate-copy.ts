import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Config from "effect/Config";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";
import { runMigrations } from "../src/persistence/Migrations.ts";

class StardustMigrateCopyError extends Schema.TaggedError<StardustMigrateCopyError>()(
  "StardustMigrateCopyError",
  { reason: Schema.String },
) {
  override get message(): string {
    return this.reason;
  }
}

const encodeMigrationLine = Schema.encodeEffect(
  Schema.fromJsonString(
    Schema.Struct({ id: Schema.Number, name: Schema.String, milliseconds: Schema.Number }),
  ),
);

const migrateCopy = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  const filename = process.argv[2];
  if (!filename || !path.isAbsolute(filename))
    return yield* new StardustMigrateCopyError({ reason: "Expected absolute snapshot path" });
  // The directory that holds isolated database copies is supplied by the operator; there is no
  // built-in location, so the script refuses to run until one is named.
  const allowedRoot = (yield* Config.String("T3_MIGRATE_COPY_ROOT").pipe(
    Config.withDefault(""),
  )).trim();
  if (!allowedRoot || !path.isAbsolute(allowedRoot))
    return yield* new StardustMigrateCopyError({
      reason:
        "Set T3_MIGRATE_COPY_ROOT to the absolute directory that holds isolated database copies",
    });
  const real = yield* fs.realPath(filename);
  const root = (yield* fs.realPath(allowedRoot)) + path.sep;
  if (real !== filename || !real.startsWith(root) || (yield* fs.stat(filename)).type !== "File")
    return yield* new StardustMigrateCopyError({
      reason: "Only an isolated database copy inside T3_MIGRATE_COPY_ROOT may be migrated",
    });

  yield* Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`PRAGMA journal_mode = DELETE`;
    yield* sql`PRAGMA foreign_keys = ON`;
    yield* sql`PRAGMA synchronous = FULL`;
    yield* sql`PRAGMA temp_store = MEMORY`;
    const [before] = yield* sql`SELECT MAX(migration_id) AS id FROM effect_sql_migrations`;
    if (before?.id !== 79)
      return yield* new StardustMigrateCopyError({ reason: "Expected schema79 cold copy" });
    for (let id = 80; id <= 95; id++) {
      const start = performance.now();
      const migrated = yield* runMigrations({ toMigrationInclusive: id });
      if (migrated.length !== 1 || migrated[0]?.[0] !== id)
        return yield* new StardustMigrateCopyError({ reason: "Migration ledger mismatch" });
      yield* Console.log(
        yield* encodeMigrationLine({
          id,
          name: migrated[0][1],
          milliseconds: performance.now() - start,
        }),
      );
    }
  }).pipe(Effect.provide(NodeSqliteClient.layer({ filename })));
});

migrateCopy.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
