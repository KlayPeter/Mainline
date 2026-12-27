import {
  isShopItem,
  isShopRedeemResponse,
  isShopRedemption,
  isShopSnapshot,
  type ShopItem,
  type ShopItemCreateInput,
  type ShopItemUpdateInput,
  type ShopRedeemResponse,
  type ShopRedemption,
  type ShopSnapshot,
} from "@mainline/contracts";

export class ShopApiError extends Error {}

async function getErrorMessage(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => undefined);
  if (typeof payload === "object" && payload !== null && "message" in payload) {
    const message = (payload as Record<string, unknown>).message;
    if (typeof message === "string" && message) {
      return message;
    }
  }
  return "积分兑换操作暂时没有完成，请稍后再试。";
}

export async function fetchShopSnapshot(signal?: AbortSignal): Promise<ShopSnapshot> {
  const response = await fetch("/api/shop", { signal });
  if (!response.ok) {
    throw new ShopApiError(await getErrorMessage(response));
  }
  const payload: unknown = await response.json();
  if (!isShopSnapshot(payload)) {
    throw new ShopApiError("本地服务返回了无法识别的兑换架数据。");
  }
  return payload;
}

export async function createShopItem(input: ShopItemCreateInput): Promise<ShopItem> {
  const response = await fetch("/api/shop/items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new ShopApiError(await getErrorMessage(response));
  }
  const payload: unknown = await response.json();
  if (!isShopItem(payload)) {
    throw new ShopApiError("本地服务返回了无法识别的奖励项。");
  }
  return payload;
}

export async function updateShopItem(id: string, input: ShopItemUpdateInput): Promise<ShopItem> {
  const response = await fetch(`/api/shop/items/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new ShopApiError(await getErrorMessage(response));
  }
  const payload: unknown = await response.json();
  if (!isShopItem(payload)) {
    throw new ShopApiError("本地服务返回了无法识别的奖励项。");
  }
  return payload;
}

export async function redeemShopItem(id: string): Promise<ShopRedeemResponse> {
  const response = await fetch(`/api/shop/items/${id}/redeem`, { method: "POST" });
  if (!response.ok) {
    throw new ShopApiError(await getErrorMessage(response));
  }
  const payload: unknown = await response.json();
  if (!isShopRedeemResponse(payload)) {
    throw new ShopApiError("本地服务返回了无法识别的兑换结果。");
  }
  return payload;
}

export async function markRedemptionEnjoyed(id: string): Promise<ShopRedemption> {
  const response = await fetch(`/api/shop/redemptions/${id}/enjoy`, { method: "POST" });
  if (!response.ok) {
    throw new ShopApiError(await getErrorMessage(response));
  }
  const payload: unknown = await response.json();
  if (!isShopRedemption(payload)) {
    throw new ShopApiError("本地服务返回了无法识别的兑现记录。");
  }
  return payload;
}
