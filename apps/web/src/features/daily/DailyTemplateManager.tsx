import { ArrowLeft, PencilSimple, Plus, Power, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { DailyAttribute, DailyTaskTemplate } from "@mainline/contracts";

import {
  createDailyTemplate,
  DailyApiError,
  deleteDailyTemplate,
  fetchDailyTemplates,
  updateDailyTemplate,
} from "./api";
import { getAttributeLabel } from "./daily-presentation";
import { useDialogFocus } from "./use-dialog-focus";

interface DailyTemplateManagerProps {
  onClose(): void;
  onChanged(): Promise<void> | void;
}

interface TemplateForm {
  title: string;
  details: string;
  windowStart: string;
  windowEnd: string;
  targetMinutes: string;
  required: boolean;
  attribute: DailyAttribute;
  attributeAmount: string;
  instantReward: string;
}

const emptyForm: TemplateForm = {
  title: "",
  details: "",
  windowStart: "",
  windowEnd: "",
  targetMinutes: "",
  required: true,
  attribute: "none",
  attributeAmount: "1",
  instantReward: "",
};

const attributeOptions: DailyAttribute[] = [
  "none",
  "mood",
  "health",
  "technique_knowledge",
  "technique_sport",
  "technique_other",
  "knowledge",
];

function formFrom(template: DailyTaskTemplate): TemplateForm {
  return {
    title: template.title,
    details: template.details,
    windowStart: template.windowStart ?? "",
    windowEnd: template.windowEnd ?? "",
    targetMinutes: template.targetMinutes ? String(template.targetMinutes) : "",
    required: template.required,
    attribute: template.attribute,
    attributeAmount: String(template.attributeAmount),
    instantReward: template.instantReward,
  };
}

export function DailyTemplateManager({ onClose, onChanged }: DailyTemplateManagerProps) {
  const [templates, setTemplates] = useState<DailyTaskTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<DailyTaskTemplate | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<TemplateForm>(emptyForm);
  const [busy, setBusy] = useState(false);
  const dialogRef = useDialogFocus<HTMLElement>();

  async function load() {
    setLoading(true);

    try {
      const response = await fetchDailyTemplates();
      setTemplates(response.templates);
    } catch (caught) {
      setError(caught instanceof DailyApiError ? caught.message : "日常列表暂时无法读取。");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        if (isFormOpen) {
          setIsFormOpen(false);
        } else {
          onClose();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, isFormOpen, onClose]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError(null);
    setIsFormOpen(true);
  }

  function openEdit(template: DailyTaskTemplate) {
    setEditing(template);
    setForm(formFrom(template));
    setError(null);
    setIsFormOpen(true);
  }

  function updateField<Key extends keyof TemplateForm>(key: Key, value: TemplateForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError("先给这条日常起个名字。");
      return;
    }

    setBusy(true);

    const input = {
      title: form.title.trim(),
      details: form.details.trim(),
      windowStart: form.windowStart || null,
      windowEnd: form.windowEnd || null,
      targetMinutes: form.targetMinutes ? Number(form.targetMinutes) : null,
      required: form.required,
      attribute: form.attribute,
      attributeAmount: form.attribute === "none" ? 0 : Number(form.attributeAmount || 0),
      instantReward: form.instantReward.trim(),
    };

    try {
      if (editing) {
        await updateDailyTemplate(editing.id, input);
      } else {
        await createDailyTemplate(input);
      }

      setIsFormOpen(false);
      setEditing(null);
      await load();
      await onChanged();
    } catch (caught) {
      setError(caught instanceof DailyApiError ? caught.message : "这条日常没有保存成功。");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(template: DailyTaskTemplate) {
    setBusy(true);
    setError(null);

    try {
      if (template.active) {
        await deleteDailyTemplate(template.id);
      } else {
        await updateDailyTemplate(template.id, { active: true });
      }

      await load();
      await onChanged();
    } catch (caught) {
      setError(caught instanceof DailyApiError ? caught.message : "这条日常没有更新成功。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="sleep-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <section
        aria-labelledby="daily-manager-title"
        aria-modal="true"
        className="sleep-sheet daily-manager"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="sleep-sheet__header">
          <div>
            <p className="section-kicker">{isFormOpen ? (editing ? "编辑日常" : "新增日常") : "日常模板"}</p>
            <h2 id="daily-manager-title">
              {isFormOpen ? (editing ? "调整这条日常" : "加一条每天要做的小事") : "管理日常"}
            </h2>
          </div>
          <button aria-label="关闭日常管理" className="icon-button" disabled={busy} onClick={onClose} type="button">
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {error ? <p className="form-error" role="alert">{error}</p> : null}

        {isFormOpen ? (
          <form className="task-form daily-template-form" onSubmit={handleSubmit}>
            <label className="form-field">
              <span>标题</span>
              <input
                autoFocus
                maxLength={120}
                onChange={(event) => updateField("title", event.target.value)}
                placeholder="例如：多邻国 20 分钟"
                required
                value={form.title}
              />
            </label>

            <label className="form-field">
              <span>具体内容（可选）</span>
              <textarea
                maxLength={1000}
                onChange={(event) => updateField("details", event.target.value)}
                placeholder="写下完成标准，越具体越容易勾。"
                rows={2}
                value={form.details}
              />
            </label>

            <div className="form-grid">
              <label className="form-field">
                <span>从几点开始（可选）</span>
                <input
                  onChange={(event) => updateField("windowStart", event.target.value)}
                  type="time"
                  value={form.windowStart}
                />
              </label>
              <label className="form-field">
                <span>到几点结束（可选）</span>
                <input
                  onChange={(event) => updateField("windowEnd", event.target.value)}
                  type="time"
                  value={form.windowEnd}
                />
              </label>
            </div>

            <div className="form-grid">
              <label className="form-field">
                <span>目标时长（分钟）</span>
                <input
                  inputMode="numeric"
                  max={600}
                  min={1}
                  onChange={(event) => updateField("targetMinutes", event.target.value)}
                  placeholder="例如 20"
                  type="number"
                  value={form.targetMinutes}
                />
              </label>
              <label className="form-field">
                <span>属性奖励</span>
                <select
                  onChange={(event) => {
                    const attribute = event.target.value as DailyAttribute;
                    updateField("attribute", attribute);
                    if (attribute !== "none" && !form.attributeAmount) {
                      updateField("attributeAmount", "1");
                    }
                  }}
                  value={form.attribute}
                >
                  {attributeOptions.map((attribute) => (
                    <option key={attribute} value={attribute}>
                      {getAttributeLabel(attribute)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {form.attribute !== "none" ? (
              <label className="form-field">
                <span>属性加多少</span>
                <input
                  max={20}
                  min={0}
                  onChange={(event) => updateField("attributeAmount", event.target.value)}
                  type="number"
                  value={form.attributeAmount}
                />
              </label>
            ) : null}

            <label className="form-field">
              <span>即时奖励（可选）</span>
              <input
                maxLength={120}
                onChange={(event) => updateField("instantReward", event.target.value)}
                placeholder="例如：洗完澡可以刷 10 分钟手机"
                value={form.instantReward}
              />
            </label>

            <label className="memory-check">
              <input
                checked={form.required}
                onChange={(event) => updateField("required", event.target.checked)}
                type="checkbox"
              />
              必做（漏做会扣心情）
            </label>

            <footer className="composer-actions">
              <button className="text-button" disabled={busy} onClick={() => setIsFormOpen(false)} type="button">
                <ArrowLeft size={16} aria-hidden="true" />
                返回列表
              </button>
              <button className="primary-button" disabled={busy} type="submit">
                {busy ? "正在保存" : editing ? "保存调整" : "添加日常"}
              </button>
            </footer>
          </form>
        ) : (
          <>
            <button className="primary-button daily-manager__add" disabled={busy} onClick={openCreate} type="button">
              <Plus size={18} weight="bold" aria-hidden="true" />
              新增日常
            </button>

            {loading ? <p className="task-state">正在读取日常…</p> : null}

            {!loading && templates.length === 0 ? (
              <p className="task-state">还没有日常。先加一条每天都想做的事。</p>
            ) : null}

            <ul className="daily-template-list">
              {[...templates]
                .sort((left, right) => Number(right.active) - Number(left.active))
                .map((template) => (
                  <li className={`daily-template-row ${template.active ? "" : "daily-template-row--inactive"}`} key={template.id}>
                    <div className="daily-template-row__body">
                      <p className="daily-template-row__title">{template.title}</p>
                      <p className="daily-template-row__meta">
                        {template.windowStart ? `${template.windowStart}${template.windowEnd ? `–${template.windowEnd}` : ""} · ` : ""}
                        {template.targetMinutes ? `${template.targetMinutes} 分钟 · ` : ""}
                        {template.attribute !== "none"
                          ? `${getAttributeLabel(template.attribute)} +${template.attributeAmount}`
                          : "不配属性"}
                        {template.required ? " · 必做" : " · 可选"}
                      </p>
                    </div>
                    <div className="daily-template-row__actions">
                      <button aria-label={`编辑：${template.title}`} className="small-icon-action" disabled={busy} onClick={() => openEdit(template)} title="编辑" type="button">
                        <PencilSimple size={18} aria-hidden="true" />
                      </button>
                      <button
                        aria-label={`${template.active ? "停用" : "启用"}：${template.title}`}
                        className="small-icon-action"
                        disabled={busy}
                        onClick={() => void toggleActive(template)}
                        title={template.active ? "停用" : "启用"}
                        type="button"
                      >
                        <Power size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
