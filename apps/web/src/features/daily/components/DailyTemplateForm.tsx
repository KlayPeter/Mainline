import { ArrowLeft } from "@phosphor-icons/react";
import type { FormEvent } from "react";

import type { DailyAttribute, DailyTaskTemplate } from "@mainline/contracts";

import { getAttributeLabel } from "../daily-presentation";

export interface DailyTemplateFormState {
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

export const emptyDailyTemplateForm: DailyTemplateFormState = {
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

export function formFromDailyTemplate(template: DailyTaskTemplate): DailyTemplateFormState {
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

interface DailyTemplateFormProps {
  busy: boolean;
  editing: DailyTaskTemplate | null;
  form: DailyTemplateFormState;
  onBack(): void;
  onFieldChange<Key extends keyof DailyTemplateFormState>(key: Key, value: DailyTemplateFormState[Key]): void;
  onSubmit(event: FormEvent<HTMLFormElement>): void;
}

export function DailyTemplateForm({
  busy,
  editing,
  form,
  onBack,
  onFieldChange,
  onSubmit,
}: DailyTemplateFormProps) {
  return (
    <form className="task-form daily-template-form" onSubmit={onSubmit}>
      <label className="form-field">
        <span>标题</span>
        <input
          autoFocus
          maxLength={120}
          onChange={(event) => onFieldChange("title", event.target.value)}
          placeholder="例如：多邻国 20 分钟"
          required
          value={form.title}
        />
      </label>

      <label className="form-field">
        <span>具体内容（可选）</span>
        <textarea
          maxLength={1000}
          onChange={(event) => onFieldChange("details", event.target.value)}
          placeholder="写下完成标准，越具体越容易勾。"
          rows={2}
          value={form.details}
        />
      </label>

      <div className="form-grid">
        <label className="form-field">
          <span>从几点开始（可选）</span>
          <input onChange={(event) => onFieldChange("windowStart", event.target.value)} type="time" value={form.windowStart} />
        </label>
        <label className="form-field">
          <span>到几点结束（可选）</span>
          <input onChange={(event) => onFieldChange("windowEnd", event.target.value)} type="time" value={form.windowEnd} />
        </label>
      </div>

      <div className="form-grid">
        <label className="form-field">
          <span>目标时长（分钟）</span>
          <input
            inputMode="numeric"
            max={600}
            min={1}
            onChange={(event) => onFieldChange("targetMinutes", event.target.value)}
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
              onFieldChange("attribute", attribute);
              if (attribute !== "none" && !form.attributeAmount) {
                onFieldChange("attributeAmount", "1");
              }
            }}
            value={form.attribute}
          >
            {attributeOptions.map((attribute) => (
              <option key={attribute} value={attribute}>{getAttributeLabel(attribute)}</option>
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
            onChange={(event) => onFieldChange("attributeAmount", event.target.value)}
            type="number"
            value={form.attributeAmount}
          />
        </label>
      ) : null}

      <label className="form-field">
        <span>即时奖励（可选）</span>
        <input
          maxLength={120}
          onChange={(event) => onFieldChange("instantReward", event.target.value)}
          placeholder="例如：洗完澡可以刷 10 分钟手机"
          value={form.instantReward}
        />
      </label>

      <label className="memory-check">
        <input
          checked={form.required}
          onChange={(event) => onFieldChange("required", event.target.checked)}
          type="checkbox"
        />
        必做（漏做会扣心情）
      </label>

      <footer className="composer-actions">
        <button className="text-button" disabled={busy} onClick={onBack} type="button">
          <ArrowLeft aria-hidden="true" size={16} />
          返回列表
        </button>
        <button className="primary-button" disabled={busy} type="submit">
          {busy ? "正在保存" : editing ? "保存调整" : "添加日常"}
        </button>
      </footer>
    </form>
  );
}
