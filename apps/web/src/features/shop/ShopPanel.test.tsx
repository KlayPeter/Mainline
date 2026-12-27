import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ShopPanel } from "./ShopPanel";

const initialSnapshot = {
  points: 12,
  items: [
    {
      id: "item-coffee",
      title: "精品手冲咖啡",
      description: "下午歇一会儿",
      costPoints: 8,
      active: true,
      createdAt: "2026-12-27T08:00:00.000Z",
      updatedAt: "2026-12-27T08:00:00.000Z",
    },
    {
      id: "item-game",
      title: "买新游戏",
      description: "",
      costPoints: 50,
      active: true,
      createdAt: "2026-12-27T08:00:00.000Z",
      updatedAt: "2026-12-27T08:00:00.000Z",
    },
  ],
  redemptions: [],
};

describe("ShopPanel", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("redeems an affordable reward, notifies parent, and marks the redemption enjoyed", async () => {
    const onPointsChanged = vi.fn();
    let redeemed = false;
    let enjoyed = false;
    const redemption = {
      id: "redemption-1",
      itemId: "item-coffee",
      itemTitle: "精品手冲咖啡",
      costPoints: 8,
      status: "pending" as const,
      redeemedAt: "2026-12-27T09:00:00.000Z",
      enjoyedAt: null,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/shop") {
        return Response.json({
          ...initialSnapshot,
          points: redeemed ? 4 : 12,
          redemptions: redeemed ? [{ ...redemption, status: enjoyed ? "enjoyed" : "pending", enjoyedAt: enjoyed ? "2026-12-27T10:00:00.000Z" : null }] : [],
        });
      }
      if (url === "/api/shop/items/item-coffee/redeem" && init?.method === "POST") {
        redeemed = true;
        return Response.json({ points: 4, redemption });
      }
      if (url === "/api/shop/redemptions/redemption-1/enjoy" && init?.method === "POST") {
        enjoyed = true;
        return Response.json({ ...redemption, status: "enjoyed", enjoyedAt: "2026-12-27T10:00:00.000Z" });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ShopPanel onPointsChanged={onPointsChanged} />);
    expect(await screen.findByText("可用 12 积分")).toBeVisible();
    expect(screen.getByRole("button", { name: "兑换：买新游戏" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "兑换：精品手冲咖啡" }));
    expect(await screen.findByText("已兑换「精品手冲咖啡」，剩余 4 积分。")).toBeVisible();
    expect(onPointsChanged).toHaveBeenCalledTimes(1);

    fireEvent.click(await screen.findByRole("button", { name: "标记已享用：精品手冲咖啡" }));
    expect(await screen.findByText("已记录享用：精品手冲咖啡")).toBeVisible();
  });
});
