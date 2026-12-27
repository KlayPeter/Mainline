import type { Migration } from "./types.js";

export const rewardShopMigrations: readonly Migration[] = [
  {
    id: "20261227_019_reward_shop",
    apply(database) {
      database.exec(`
        CREATE TABLE reward_shop_items (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          cost_points INTEGER NOT NULL CHECK (cost_points BETWEEN 1 AND 10000),
          active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX reward_shop_items_by_active
        ON reward_shop_items (active, cost_points, created_at);

        CREATE TABLE reward_redemptions (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL REFERENCES reward_shop_items(id) ON DELETE RESTRICT,
          item_title TEXT NOT NULL,
          cost_points INTEGER NOT NULL CHECK (cost_points BETWEEN 1 AND 10000),
          status TEXT NOT NULL CHECK (status IN ('pending', 'enjoyed')),
          redeemed_at TEXT NOT NULL,
          enjoyed_at TEXT
        ) STRICT;

        CREATE INDEX reward_redemptions_by_status_and_time
        ON reward_redemptions (status, redeemed_at DESC);
      `);
    },
  },
];
