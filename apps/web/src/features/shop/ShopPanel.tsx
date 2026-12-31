import { Check, PencilSimple, Plus, Power } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";

import type { ShopItem, ShopRedemption, ShopSnapshot } from "@mainline/contracts";

import { FeedbackBanner } from "../../components/FeedbackBanner";
import { GameIcon } from "../../components/GameIcon";
import { playGameSfx } from "../../components/game-sfx";
import { emitMissionToast, emitStatsChanged } from "../shell/hud-events";
import {
  fetchShopSnapshot,
  markRedemptionEnjoyed,
  redeemShopItem,
  ShopApiError,
  updateShopItem,
} from "./api";
import { ShopItemDialog } from "./ShopItemDialog";
import "./shop.css";

interface ShopPanelProps {
  onPointsChanged?(): void;
  refreshTrigger?: number;
}

export function ShopPanel({ onPointsChanged, refreshTrigger = 0 }: ShopPanelProps) {
  const [snapshot, setSnapshot] = useState<ShopSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialogItem, setDialogItem] = useState<ShopItem | "create" | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const next = await fetchShopSnapshot(signal);
      setSnapshot(next);
      setError(null);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        return;
      }
      setError(caught instanceof ShopApiError ? caught.message : "积分兑换架暂时无法读取。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, refreshTrigger]);

  async function handleRedeem(item: ShopItem) {
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      const result = await redeemShopItem(item.id);
      setSnapshot((current) =>
        current
          ? { ...current, points: result.points, redemptions: [result.redemption, ...current.redemptions] }
          : current,
      );
      setNotice(`已兑换「${item.title}」，剩余 ${result.points} 积分。`);
      emitStatsChanged();
      playGameSfx("redeem");
      emitMissionToast({
        badge: "REWARD CLAIMED",
        title: item.title,
        subtitle: `消耗 ${item.costPoints} 积分 · 剩余 ${result.points} 积分`,
        icon: "present",
        tone: "emerald",
      });
      onPointsChanged?.();
    } catch (caught) {
      setError(caught instanceof ShopApiError ? caught.message : "这次兑换没有完成，请稍后再试。");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(item: ShopItem) {
    setBusyId(item.id);
    setError(null);
    try {
      await updateShopItem(item.id, { active: !item.active });
      await load();
      setNotice(item.active ? `已下架：${item.title}` : `已重新上架：${item.title}`);
    } catch (caught) {
      setError(caught instanceof ShopApiError ? caught.message : "奖励状态没有更新成功。");
    } finally {
      setBusyId(null);
    }
  }

  async function handleEnjoy(redemption: ShopRedemption) {
    setBusyId(redemption.id);
    setError(null);
    try {
      await markRedemptionEnjoyed(redemption.id);
      await load();
      setNotice(`已记录享用：${redemption.itemTitle}`);
    } catch (caught) {
      setError(caught instanceof ShopApiError ? caught.message : "状态更新失败，请稍后再试。");
    } finally {
      setBusyId(null);
    }
  }

  const points = snapshot?.points ?? 0;
  const items = snapshot?.items ?? [];
  const pendingRedemptions = (snapshot?.redemptions ?? []).filter((item) => item.status === "pending");

  return (
    <section aria-labelledby="shop-heading" className="task-section shop-panel">
      <div className="section-heading shop-panel__head">
        <div className="shop-panel__title">
          <GameIcon name="chest" size={20} tone="sunset" />
          <h2 id="shop-heading">积分兑换架</h2>
        </div>
        <div className="shop-panel__meta">
          <span className="shop-points-badge">
            <GameIcon name="coins" size={16} tone="emerald" />
            可用 {points} 积分
          </span>
          <button className="small-action" onClick={() => setDialogItem("create")} type="button">
            <Plus aria-hidden="true" size={15} weight="bold" /> 新建奖励
          </button>
        </div>
      </div>

      <FeedbackBanner message={error} tone="error" />
      <FeedbackBanner message={notice} />

      {loading ? <p className="task-state">正在读取积分兑换架…</p> : null}

      {!loading && items.length === 0 ? (
        <p className="task-state">还没有自定义积分奖励。把日常攒下的积分换成你真心想享受的现实回报吧。</p>
      ) : null}

      {items.length > 0 ? (
        <ul className="shop-item-list">
          {items.map((item) => {
            const affordable = points >= item.costPoints;
            return (
              <li className={`shop-item-card ${item.active ? "" : "shop-item-card--inactive"}`} key={item.id}>
                <div className="shop-item-card__body">
                  <strong>{item.title}</strong>
                  {item.description ? <p>{item.description}</p> : null}
                  <span className="shop-item-card__cost">{item.costPoints} 积分{item.active ? "" : " · 已下架"}</span>
                </div>
                <div className="shop-item-card__actions">
                  {item.active ? (
                    <button
                      aria-label={`兑换：${item.title}`}
                      className="small-action small-action--signal"
                      disabled={busyId === item.id || !affordable}
                      onClick={() => void handleRedeem(item)}
                      type="button"
                    >
                      {affordable ? "兑换" : "积分不足"}
                    </button>
                  ) : null}
                  <button
                    aria-label={`编辑奖励：${item.title}`}
                    className="small-icon-action"
                    disabled={busyId === item.id}
                    onClick={() => setDialogItem(item)}
                    type="button"
                  >
                    <PencilSimple aria-hidden="true" size={16} />
                  </button>
                  <button
                    aria-label={`${item.active ? "下架" : "上架"}：${item.title}`}
                    className="small-icon-action"
                    disabled={busyId === item.id}
                    onClick={() => void handleToggleActive(item)}
                    type="button"
                  >
                    <Power aria-hidden="true" size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {pendingRedemptions.length > 0 ? (
        <div className="shop-redemptions">
          <h3>已兑换待享用（{pendingRedemptions.length}）</h3>
          <ul className="shop-redemption-list">
            {pendingRedemptions.map((entry) => (
              <li key={entry.id}>
                <span>{entry.itemTitle} <small>-{entry.costPoints} 积分</small></span>
                <button
                  aria-label={`标记已享用：${entry.itemTitle}`}
                  className="small-action"
                  disabled={busyId === entry.id}
                  onClick={() => void handleEnjoy(entry)}
                  type="button"
                >
                  <Check aria-hidden="true" size={15} weight="bold" /> 已享用
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {dialogItem ? (
        <ShopItemDialog
          item={dialogItem === "create" ? undefined : dialogItem}
          onClose={() => setDialogItem(null)}
          onSaved={async (message) => {
            setDialogItem(null);
            await load();
            setNotice(message);
          }}
        />
      ) : null}
    </section>
  );
}
