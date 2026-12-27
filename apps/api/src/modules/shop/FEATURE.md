---
feature_id: reward-shop
name: 个人积分兑换架
status: active
last_reviewed: 2026-12-27
---

# 个人积分兑换架

让用户自定义现实奖励与所需积分，通过 `stat_ledger` 负向账目消费积分并记录已兑现享用状态，闭合积分正向获取与消费链路。

## 实现流程图

```mermaid
flowchart LR
    User["用户定义奖励项"] --> Items["POST / PATCH /shop/items"]
    Items --> ShopDb[("reward_shop_items")]
    Redeem["用户点击兑换"] --> Api["POST /shop/items/:id/redeem"]
    Api --> Tx["SQLite 单事务"]
    Tx --> Check["校验余额 >= cost_points"]
    Check --> Ledger[("stat_ledger 写入 -cost_points")]
    Check --> Record[("reward_redemptions pending")]
    Enjoy["用户点击已享用"] --> Done["POST /shop/redemptions/:id/enjoy"]
```

## 能力边界

### 目标

- 允许用户新建、编辑、上架/下架自定义现实奖励项与积分标价。
- 兑换操作在单一 SQLite 事务内校验余额、扣减 `stat_ledger` 积分并生成兑换记录，确保余额永不为负且全账本可追溯。
- 支持将待享用兑换标记为已享用，并随 v1 本地备份完整导出与恢复（兼容不含商店字段的旧版备份）。

### 非目标

- 不做抽卡、盲盒、外部支付或全局商城。
- 不允许负积分透支或删除已有兑换历史。

## 核心规则

1. `reward_shop_items.cost_points` 范围为 1 到 10000 整数；停用（下架）后的项目不可兑换，但历史兑换记录仍保留。
2. 兑换在 `BEGIN IMMEDIATE` 事务内校验当前 `statsRepository.getStats().points >= item.costPoints`，随后写入 `stat_ledger`（`source_type='reward_redemption'`、`stat='points'`、`amount=-costPoints`）与 `reward_redemptions` 记录。
3. 前端在「我的 → 角色」中展示积分兑换架，兑换成功后实时联动刷新 `StatsPanel` 积分余额。

## 代码地图

### 主要实现

- `packages/contracts/src/shop.ts`：奖励项、兑换记录与快照 TypeBox Schema。
- `apps/api/src/platform/database/migrations/019-reward-shop.ts`：`reward_shop_items` 与 `reward_redemptions` 迁移。
- `apps/api/src/modules/shop/routes.ts`、`service.ts`、`repository.ts`、`errors.ts`：积分兑换架后端模块。
- `apps/api/src/platform/backup/local-backup-service.ts`、`restore-data.ts`：商店数据备份与向后兼容恢复。
- `apps/web/src/features/shop/ShopPanel.tsx`、`ShopItemDialog.tsx`、`api.ts`、`shop.css`：前端兑换架界面与弹窗。

### 主要测试

- `apps/api/src/modules/shop/routes.test.ts`：赚积分、余额不足拦截、原子扣减账本、标记享用、下架保护与新旧备份兼容。
- `apps/web/src/features/shop/ShopPanel.test.tsx`：前端兑换、父级积分联动刷新与标记已享用。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-27 | 上线个人积分兑换架、账本原子扣分与 v1 本地备份兼容 | `pnpm check` |
