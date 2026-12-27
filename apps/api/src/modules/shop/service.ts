import { randomUUID } from "node:crypto";

import type {
  ShopItem,
  ShopItemCreateInput,
  ShopItemUpdateInput,
  ShopRedeemResponse,
  ShopRedemption,
  ShopSnapshot,
} from "@mainline/contracts";

import type { StatsRepository } from "../stats/repository.js";
import { ShopDomainError } from "./errors.js";
import type { ShopRepository } from "./repository.js";

function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) {
    throw new ShopDomainError("SHOP_VALIDATION", "奖励名称不能为空。", 422);
  }
  return trimmed;
}

export class ShopService {
  constructor(
    private readonly repository: ShopRepository,
    private readonly statsRepository: StatsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  getSnapshot(): ShopSnapshot {
    return {
      points: this.statsRepository.getStats().points,
      items: this.repository.listItems(),
      redemptions: this.repository.listRedemptions(),
    };
  }

  createItem(input: ShopItemCreateInput): ShopItem {
    const nowIso = this.now().toISOString();
    return this.repository.createItem({
      id: randomUUID(),
      title: normalizeTitle(input.title),
      description: input.description?.trim() ?? "",
      costPoints: input.costPoints,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  updateItem(id: string, input: ShopItemUpdateInput): ShopItem {
    const existing = this.repository.findItem(id);
    if (!existing) {
      throw new ShopDomainError("SHOP_NOT_FOUND", "没有找到这条积分奖励。", 404);
    }

    return this.repository.updateItem(
      id,
      {
        title: input.title !== undefined ? normalizeTitle(input.title) : existing.title,
        description: input.description !== undefined ? input.description.trim() : existing.description,
        costPoints: input.costPoints ?? existing.costPoints,
        active: input.active ?? existing.active,
      },
      this.now().toISOString(),
    );
  }

  redeemItem(id: string): ShopRedeemResponse {
    return this.repository.transaction(() => {
      const item = this.repository.findItem(id);
      if (!item) {
        throw new ShopDomainError("SHOP_NOT_FOUND", "没有找到这条积分奖励。", 404);
      }

      if (!item.active) {
        throw new ShopDomainError("SHOP_CONFLICT", "这项奖励已下架，请先重新上架再兑换。", 409);
      }

      const currentPoints = this.statsRepository.getStats().points;
      if (currentPoints < item.costPoints) {
        throw new ShopDomainError(
          "SHOP_CONFLICT",
          `积分还不够，需要 ${item.costPoints} 积分，当前可用 ${currentPoints} 积分。`,
          409,
        );
      }

      const nowIso = this.now().toISOString();
      const redemptionId = randomUUID();
      const redemption = this.repository.createRedemption({
        id: redemptionId,
        itemId: item.id,
        itemTitle: item.title,
        costPoints: item.costPoints,
        redeemedAt: nowIso,
      });

      this.statsRepository.grant(
        "reward_redemption",
        redemptionId,
        [{ stat: "points", amount: -item.costPoints }],
        { createdAt: nowIso, note: `兑换：${item.title}` },
      );

      return {
        points: this.statsRepository.getStats().points,
        redemption,
      };
    });
  }

  markEnjoyed(redemptionId: string): ShopRedemption {
    const existing = this.repository.findRedemption(redemptionId);
    if (!existing) {
      throw new ShopDomainError("SHOP_NOT_FOUND", "没有找到这条兑换记录。", 404);
    }

    if (existing.status === "enjoyed") {
      throw new ShopDomainError("SHOP_CONFLICT", "这项兑换已经标记为享用了。", 409);
    }

    return this.repository.markEnjoyed(redemptionId, this.now().toISOString());
  }
}
