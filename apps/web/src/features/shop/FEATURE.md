---
feature_id: reward-shop
name: 个人积分兑换架（Web）
status: active
last_reviewed: 2026-12-27
---

# 个人积分兑换架（Web）

此目录是积分兑换架的浏览器入口；后端账本与事务规则记录在 `apps/api/src/modules/shop/FEATURE.md`。

## 实现流程图

```mermaid
flowchart LR
    RoleTab["我的 · 角色页签"] --> Shop["ShopPanel"]
    Shop --> Dialog["ShopItemDialog 新增/编辑奖励"]
    Shop --> Redeem["POST /api/shop/items/:id/redeem"]
    Redeem --> Sync["联动刷新 StatsPanel 积分余额"]
    Shop --> Enjoy["POST /api/shop/redemptions/:id/enjoy"]
```

## 代码地图

- `ShopPanel.tsx`、`shop.css`：积分余额徽章、自定义奖励列表、兑换操作与待享用兑换清单。
- `ShopItemDialog.tsx`：基于公共 `ModalDialog` 的新增/编辑积分奖励弹窗。
- `api.ts`：商店接口客户端与 TypeBox 响应守卫。
- `ShopPanel.test.tsx`：余额不足禁用、兑换扣分联动与标记已享用交互测试。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-27 | 上线个人积分兑换架前端并与成长属性面板联动刷新 | `pnpm check` |
