import { PencilSimple, Plus, Power } from "@phosphor-icons/react";

import type { DailyTaskTemplate } from "@mainline/contracts";

import { getAttributeLabel } from "../daily-presentation";

interface DailyTemplateListProps {
  busy: boolean;
  loading: boolean;
  templates: DailyTaskTemplate[];
  onCreate(): void;
  onEdit(template: DailyTaskTemplate): void;
  onToggleActive(template: DailyTaskTemplate): void;
}

export function DailyTemplateList({
  busy,
  loading,
  templates,
  onCreate,
  onEdit,
  onToggleActive,
}: DailyTemplateListProps) {
  const ordered = [...templates].sort((left, right) => Number(right.active) - Number(left.active));

  return (
    <>
      <button className="primary-button daily-manager__add" disabled={busy} onClick={onCreate} type="button">
        <Plus aria-hidden="true" size={18} weight="bold" />
        新增日常
      </button>

      {loading ? <p className="task-state">正在读取日常…</p> : null}

      {!loading && templates.length === 0 ? (
        <p className="task-state">还没有日常。先加一条每天都想做的事。</p>
      ) : null}

      <ul className="daily-template-list">
        {ordered.map((template) => (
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
              <button
                aria-label={`编辑：${template.title}`}
                className="small-icon-action"
                disabled={busy}
                onClick={() => onEdit(template)}
                title="编辑"
                type="button"
              >
                <PencilSimple aria-hidden="true" size={18} />
              </button>
              <button
                aria-label={`${template.active ? "停用" : "启用"}：${template.title}`}
                className="small-icon-action"
                disabled={busy}
                onClick={() => onToggleActive(template)}
                title={template.active ? "停用" : "启用"}
                type="button"
              >
                <Power aria-hidden="true" size={18} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
