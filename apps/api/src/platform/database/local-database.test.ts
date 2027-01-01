import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { afterEach, describe, expect, it } from "vitest";

import { LocalDatabase } from "./local-database.js";

describe("LocalDatabase", () => {
  const temporaryDirectories: string[] = [];

  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  it("initializes the in-memory store with its first migration", () => {
    const database = new LocalDatabase(":memory:");

    expect(database.getStatus()).toEqual({
      status: "ready",
      driver: "sqlite",
      migrationCount: 21,
    });

    database.close();
  });

  it("records migrations so reopening a local file does not apply them twice", () => {
    const directory = mkdtempSync(join(tmpdir(), "mainline-sqlite-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "mainline.sqlite");

    const firstDatabase = new LocalDatabase(databasePath);
    const firstStatus = firstDatabase.getStatus();
    firstDatabase.close();

    const reopenedDatabase = new LocalDatabase(databasePath);

    expect(existsSync(databasePath)).toBe(true);
    expect(reopenedDatabase.getStatus()).toEqual(firstStatus);

    const connection = reopenedDatabase.getConnection();
    expect((connection.prepare("PRAGMA busy_timeout").get() as { timeout: number }).timeout).toBe(5000);
    expect((connection.prepare("PRAGMA synchronous").get() as { synchronous: number }).synchronous).toBe(1);
    expect((connection.prepare("PRAGMA temp_store").get() as { temp_store: number }).temp_store).toBe(2);

    const expPlan = connection
      .prepare("EXPLAIN QUERY PLAN SELECT COALESCE(SUM(experience_granted), 0) FROM tasks WHERE status = 'completed'")
      .all() as Array<{ detail: string }>;
    expect(expPlan.some((row) => row.detail.includes("tasks_completed_experience"))).toBe(true);

    const carryoverPlan = connection
      .prepare(
        "EXPLAIN QUERY PLAN SELECT * FROM tasks WHERE scheduled_date < '2027-01-01' AND kind != 'daily' AND status IN ('planned','in_progress','paused','interrupted','pending_resolution') ORDER BY scheduled_date DESC",
      )
      .all() as Array<{ detail: string }>;
    expect(carryoverPlan.some((row) => row.detail.includes("tasks_open_non_daily_by_date"))).toBe(true);

    reopenedDatabase.close();
  });
});
