import { X } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";

import type { ShopItem } from "@mainline/contracts";

import { ModalDialog } from "../../components/ModalDialog";
import { createShopItem, ShopApiError, updateShopItem } from "./api";

interface ShopItemDialogProps {
  item?: ShopItem;
  onClose(): void;
  onSaved(message: string): Promise<void>;
}

export function ShopItemDialog({ item, onClose, onSaved }: ShopItemDialogProps) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [costPoints, setCostPoints] = useState(String(item?.costPoints ?? 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const cost = Number(costPoints);
    if (!Number.isInteger(cost) || cost < 1 || cost > 10_000) {
      setError("所需积分需要在 1 到 10000 之间。");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (item) {
        await updateShopItem(item.id, { title: title.trim(), description: description.trim(), costPoints: cost });
        await onSaved(`已更新奖励：${title.trim()}`);
      } else {
        await createShopItem({ title: title.trim(), description: description.trim(), costPoints: cost });
        await onSaved(`已上架奖励：${title.trim()}`);
      }
    } catch (caught) {
      setError(caught instanceof ShopApiError ? caught.message : "奖励暂时无法保存，请重试。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog ariaLabelledBy="shop-item-dialog-heading" busy={saving} onClose={onClose}>
      <header className="composer-header">
        <div>
          <p className="section-kicker">积分兑换架</p>
          <h2 id="shop-item-dialog-heading">{item ? "调整奖励项" : "添加一项现实奖励"}</h2>
        </div>
        <button aria-label="关闭奖励面板" className="icon-button" disabled={saving} onClick={onClose} type="button">
          <X size={20} />
        </button>
      </header>
      <form className="task-form" onSubmit={handleSubmit}>
        <label className="form-field">
          <span>奖励名称</span>
          <input
            autoFocus
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：喝一杯精品手冲 / 玩 2 小时主机游戏"
            required
            value={title}
          />
        </label>
        <label className="form-field">
          <span>所需积分</span>
          <input
            max={10000}
            min={1}
            onChange={(event) => setCostPoints(event.target.value)}
            required
            type="number"
            value={costPoints}
          />
        </label>
        <label className="form-field">
          <span>说明（可选）</span>
          <textarea
            maxLength={400}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="写下兑现方式或预算边界。"
            rows={2}
            value={description}
          />
        </label>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <footer className="composer-actions">
          <button className="text-button" disabled={saving} onClick={onClose} type="button">取消</button>
          <button className="primary-button" disabled={saving} type="submit">
            {saving ? "正在保存…" : item ? "保存奖励" : "上架奖励"}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}
