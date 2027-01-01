import type { DatabaseSync } from "node:sqlite";

import { coreMigrations } from "./migrations/001-011-core.js";
import { dailyAndGrowthMigrations } from "./migrations/012-018-daily-and-growth.js";
import { rewardShopMigrations } from "./migrations/019-reward-shop.js";
import { avatarImageMigration } from "./migrations/020-avatar-image.js";
import { performanceIndexesMigration } from "./migrations/021-performance-indexes.js";
import type { Migration } from "./migrations/types.js";

export const migrations: readonly Migration[] = [
  ...coreMigrations,
  ...dailyAndGrowthMigrations,
  ...rewardShopMigrations,
  avatarImageMigration,
  performanceIndexesMigration,
];

export function applyMigrations(database: DatabaseSync): number {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    ) STRICT;
  `);

  database.exec("BEGIN IMMEDIATE");

  try {
    const hasMigration = database.prepare("SELECT 1 FROM schema_migrations WHERE id = ?");
    const markMigration = database.prepare(
      "INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)",
    );

    for (const migration of migrations) {
      if (hasMigration.get(migration.id)) {
        continue;
      }

      migration.apply(database);
      markMigration.run(migration.id, new Date().toISOString());
    }

    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }

  return getAppliedMigrationCount(database);
}

export function getAppliedMigrationCount(database: DatabaseSync): number {
  const result = database.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get() as {
    count: number;
  };

  return result.count;
}
