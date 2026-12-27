import type { DatabaseSync } from "node:sqlite";

import type { ShopItem, ShopRedemption, ShopRedemptionStatus } from "@mainline/contracts";

interface ShopItemRow {
  id: string;
  title: string;
  description: string;
  cost_points: number;
  active: number;
  created_at: string;
  updated_at: string;
}

interface ShopRedemptionRow {
  id: string;
  item_id: string;
  item_title: string;
  cost_points: number;
  status: ShopRedemptionStatus;
  redeemed_at: string;
  enjoyed_at: string | null;
}

export interface NewShopItem {
  id: string;
  title: string;
  description: string;
  costPoints: number;
  createdAt: string;
  updatedAt: string;
}

export interface NewShopRedemption {
  id: string;
  itemId: string;
  itemTitle: string;
  costPoints: number;
  redeemedAt: string;
}

function toItem(row: ShopItemRow): ShopItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    costPoints: row.cost_points,
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRedemption(row: ShopRedemptionRow): ShopRedemption {
  return {
    id: row.id,
    itemId: row.item_id,
    itemTitle: row.item_title,
    costPoints: row.cost_points,
    status: row.status,
    redeemedAt: row.redeemed_at,
    enjoyedAt: row.enjoyed_at,
  };
}

export class ShopRepository {
  constructor(private readonly database: DatabaseSync) {}

  transaction<T>(work: () => T): T {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.database.exec("COMMIT");
      return result;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  listItems(): ShopItem[] {
    const rows = this.database
      .prepare("SELECT * FROM reward_shop_items ORDER BY active DESC, cost_points ASC, created_at ASC")
      .all() as unknown as ShopItemRow[];

    return rows.map(toItem);
  }

  findItem(id: string): ShopItem | undefined {
    const row = this.database
      .prepare("SELECT * FROM reward_shop_items WHERE id = ?")
      .get(id) as ShopItemRow | undefined;

    return row ? toItem(row) : undefined;
  }

  createItem(item: NewShopItem): ShopItem {
    this.database
      .prepare(
        `
          INSERT INTO reward_shop_items (id, title, description, cost_points, active, created_at, updated_at)
          VALUES (?, ?, ?, ?, 1, ?, ?)
        `,
      )
      .run(item.id, item.title, item.description, item.costPoints, item.createdAt, item.updatedAt);

    return this.findItem(item.id)!;
  }

  updateItem(
    id: string,
    fields: { title: string; description: string; costPoints: number; active: boolean },
    updatedAt: string,
  ): ShopItem {
    this.database
      .prepare(
        `
          UPDATE reward_shop_items
          SET title = ?, description = ?, cost_points = ?, active = ?, updated_at = ?
          WHERE id = ?
        `,
      )
      .run(fields.title, fields.description, fields.costPoints, fields.active ? 1 : 0, updatedAt, id);

    return this.findItem(id)!;
  }

  listRedemptions(limit = 30): ShopRedemption[] {
    const rows = this.database
      .prepare(
        `
          SELECT * FROM reward_redemptions
          ORDER BY status = 'pending' DESC, redeemed_at DESC
          LIMIT ?
        `,
      )
      .all(limit) as unknown as ShopRedemptionRow[];

    return rows.map(toRedemption);
  }

  findRedemption(id: string): ShopRedemption | undefined {
    const row = this.database
      .prepare("SELECT * FROM reward_redemptions WHERE id = ?")
      .get(id) as ShopRedemptionRow | undefined;

    return row ? toRedemption(row) : undefined;
  }

  createRedemption(redemption: NewShopRedemption): ShopRedemption {
    this.database
      .prepare(
        `
          INSERT INTO reward_redemptions (id, item_id, item_title, cost_points, status, redeemed_at, enjoyed_at)
          VALUES (?, ?, ?, ?, 'pending', ?, NULL)
        `,
      )
      .run(
        redemption.id,
        redemption.itemId,
        redemption.itemTitle,
        redemption.costPoints,
        redemption.redeemedAt,
      );

    return this.findRedemption(redemption.id)!;
  }

  markEnjoyed(id: string, enjoyedAt: string): ShopRedemption {
    this.database
      .prepare("UPDATE reward_redemptions SET status = 'enjoyed', enjoyed_at = ? WHERE id = ?")
      .run(enjoyedAt, id);

    return this.findRedemption(id)!;
  }
}
