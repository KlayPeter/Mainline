import { X } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";

import type { DailyTaskTemplate } from "@mainline/contracts";

import { ModalDialog } from "../../components/ModalDialog";
import {
  createDailyTemplate,
  DailyApiError,
  deleteDailyTemplate,
  fetchDailyTemplates,
  updateDailyTemplate,
} from "./api";
import {
  DailyTemplateForm,
  emptyDailyTemplateForm,
  formFromDailyTemplate,
  type DailyTemplateFormState,
} from "./components/DailyTemplateForm";
import { DailyTemplateList } from "./components/DailyTemplateList";

interface DailyTemplateManagerProps {
  onClose(): void;
  onChanged(): Promise<void> | void;
}

export function DailyTemplateManager({ onClose, onChanged }: DailyTemplateManagerProps) {
  const [templates, setTemplates] = useState<DailyTaskTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<DailyTaskTemplate | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<DailyTemplateFormState>(emptyDailyTemplateForm);
  const [busy, setBusy] = useState(false);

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

  function openCreate() {
    setEditing(null);
    setForm(emptyDailyTemplateForm);
    setError(null);
    setIsFormOpen(true);
  }

  function openEdit(template: DailyTaskTemplate) {
    setEditing(template);
    setForm(formFromDailyTemplate(template));
    setError(null);
    setIsFormOpen(true);
  }

  function updateField<Key extends keyof DailyTemplateFormState>(key: Key, value: DailyTemplateFormState[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
    <ModalDialog
      ariaLabelledBy="daily-manager-title"
      backdropClassName="sleep-backdrop"
      busy={busy}
      closeOnBackdropClick
      dialogClassName="sleep-sheet daily-manager"
      onClose={() => (isFormOpen ? setIsFormOpen(false) : onClose())}
    >
      <header className="sleep-sheet__header">
        <div>
          <p className="section-kicker">{isFormOpen ? (editing ? "编辑日常" : "新增日常") : "日常模板"}</p>
          <h2 id="daily-manager-title">
            {isFormOpen ? (editing ? "调整这条日常" : "加一条每天要做的小事") : "管理日常"}
          </h2>
        </div>
        <button aria-label="关闭日常管理" className="icon-button" disabled={busy} onClick={onClose} type="button">
          <X aria-hidden="true" size={20} />
        </button>
      </header>

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      {isFormOpen ? (
        <DailyTemplateForm
          busy={busy}
          editing={editing}
          form={form}
          onBack={() => setIsFormOpen(false)}
          onFieldChange={updateField}
          onSubmit={handleSubmit}
        />
      ) : (
        <DailyTemplateList
          busy={busy}
          loading={loading}
          onCreate={openCreate}
          onEdit={openEdit}
          onToggleActive={(template) => void toggleActive(template)}
          templates={templates}
        />
      )}
    </ModalDialog>
  );
}
