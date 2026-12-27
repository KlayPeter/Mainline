import type { BackupDocument } from "@mainline/contracts";
import { afterEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";

describe("reward shop routes", () => {
  const apps: ReturnType<typeof createApp>[] = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  function createTestApp(now: () => Date = () => new Date(2026, 11, 27, 12, 0)) {
    const app = createApp({ databasePath: ":memory:", now });
    apps.push(app);
    return app;
  }

  it("lets users define rewards, spend earned points atomically in stat_ledger, and mark redemptions enjoyed", async () => {
    const app = createTestApp();

    // Earn points by completing two daily tasks (+4 pts) and closing the day all-done (+2 pts = 6 pts total)
    const t1 = await app.inject({ method: "POST", url: "/daily-templates", payload: { title: "早起喝水", required: true } });
    const t2 = await app.inject({ method: "POST", url: "/daily-templates", payload: { title: "阅读 20 分钟", required: true } });
    expect(t1.statusCode).toBe(201);
    expect(t2.statusCode).toBe(201);

    const tasks = (await app.inject({ method: "GET", url: "/tasks?date=2026-12-27" })).json().tasks as Array<{ id: string }>;
    for (const task of tasks) {
      expect((await app.inject({ method: "POST", url: `/daily-tasks/${task.id}/complete` })).statusCode).toBe(200);
    }
    expect((await app.inject({ method: "POST", url: "/days/2026-12-27/close", payload: { mode: "sleep" } })).statusCode).toBe(200);

    const statsBefore = (await app.inject({ method: "GET", url: "/stats" })).json();
    expect(statsBefore).toMatchObject({ points: 6, level: 1, currentLevelExp: 10, nextLevelExp: 50 });

    const createdItem = await app.inject({
      method: "POST",
      url: "/shop/items",
      payload: { title: "一杯手冲咖啡", description: "工作日下午奖励自己", costPoints: 5 },
    });
    expect(createdItem.statusCode).toBe(201);
    const itemId = createdItem.json().id as string;

    const expensiveItem = await app.inject({
      method: "POST",
      url: "/shop/items",
      payload: { title: "买新游戏", costPoints: 50 },
    });
    const expensiveId = expensiveItem.json().id as string;

    // Cannot afford expensive item
    const rejected = await app.inject({ method: "POST", url: `/shop/items/${expensiveId}/redeem` });
    expect(rejected.statusCode).toBe(409);

    // Redeem affordable item
    const redeemed = await app.inject({ method: "POST", url: `/shop/items/${itemId}/redeem` });
    expect(redeemed.statusCode).toBe(200);
    expect(redeemed.json()).toMatchObject({
      points: 1,
      redemption: { itemId, itemTitle: "一杯手冲咖啡", costPoints: 5, status: "pending", enjoyedAt: null },
    });

    // Stats points reflect ledger deduction immediately
    const statsAfter = (await app.inject({ method: "GET", url: "/stats" })).json();
    expect(statsAfter.points).toBe(1);

    // Mark redemption enjoyed
    const redemptionId = redeemed.json().redemption.id as string;
    const enjoyed = await app.inject({ method: "POST", url: `/shop/redemptions/${redemptionId}/enjoy` });
    expect(enjoyed.statusCode).toBe(200);
    expect(enjoyed.json()).toMatchObject({ id: redemptionId, status: "enjoyed" });
    expect(enjoyed.json().enjoyedAt).toBeTruthy();

    // Deactivating item prevents future redemptions
    const updated = await app.inject({
      method: "PATCH",
      url: `/shop/items/${itemId}`,
      payload: { active: false },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().active).toBe(false);
    expect((await app.inject({ method: "POST", url: `/shop/items/${itemId}/redeem` })).statusCode).toBe(409);

    // Backup export + restore preserves shop items, redemptions, and points balance
    const backup = (await app.inject({ method: "GET", url: "/system/backup" })).json() as BackupDocument;
    expect(backup.data.shopItems).toHaveLength(2);
    expect(backup.data.shopRedemptions).toHaveLength(1);

    const restoredApp = createTestApp();
    const restoreRes = await restoredApp.inject({ method: "POST", url: "/system/backup/restore", payload: backup });
    expect(restoreRes.statusCode, restoreRes.body).toBe(200);
    const restoredShop = (await restoredApp.inject({ method: "GET", url: "/shop" })).json();
    expect(restoredShop).toMatchObject({
      points: 1,
      items: expect.arrayContaining([expect.objectContaining({ id: itemId, active: false })]),
      redemptions: [expect.objectContaining({ id: redemptionId, status: "enjoyed" })],
    });

    // Legacy backup without shopItems/shopRedemptions restores cleanly
    const legacyBackup: BackupDocument = {
      ...backup,
      data: { ...backup.data },
    };
    delete legacyBackup.data.shopItems;
    delete legacyBackup.data.shopRedemptions;
    const legacyApp = createTestApp();
    const legacyRes = await legacyApp.inject({ method: "POST", url: "/system/backup/restore", payload: legacyBackup });
    expect(legacyRes.statusCode, legacyRes.body).toBe(200);
  });
});
