import { useState, type FormEvent } from "react";

import type { Chapter, Goal, LifeDomain } from "@mainline/contracts";

import { ModalDialog } from "../../../components/ModalDialog";
import { getTodayDate } from "../../tasks/task-presentation";
import { createChapter, createGoal, editGoal, GoalApiError, setGoalArchived } from "../api";
import { goalDomains } from "./domains";

export type GoalEditorState =
  | { kind: "chapter" }
  | { kind: "create"; chapter: Chapter }
  | { kind: "edit" | "archive"; goal: Goal };

interface GoalEditorDialogProps {
  chapters: Chapter[];
  editor: GoalEditorState;
  onClose(): void;
  onSaved(message: string, chapterId?: string): Promise<void>;
}

export function GoalEditorDialog({ chapters, editor, onClose, onSaved }: GoalEditorDialogProps) {
  const editing = editor.kind === "edit" ? editor.goal : undefined;
  const archiving = editor.kind === "archive" ? editor.goal : undefined;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);

    try {
      if (editor.kind === "chapter") {
        const chapter = await createChapter({
          domain: fields.get("domain") as LifeDomain,
          title: String(fields.get("title")),
          description: String(fields.get("description")),
          startedOn: String(fields.get("startedOn")),
          ...(fields.get("endsOn") ? { endsOn: String(fields.get("endsOn")) } : {}),
        });
        await onSaved("章节已创建。", chapter.id);
      } else if (editor.kind === "archive") {
        const archived = !editor.goal.archivedAt;
        await setGoalArchived(editor.goal.id, archived);
        await onSaved(archived ? "目标已归档。" : "目标已恢复。");
      } else {
        const fieldsForGoal = {
          chapterId: editor.kind === "create" ? editor.chapter.id : String(fields.get("chapterId")),
          title: String(fields.get("title")),
          definition: String(fields.get("definition")),
          metric: String(fields.get("metric")),
          targetValue: Number(fields.get("targetValue")),
        };
        const targetDate = String(fields.get("targetDate") ?? "");
        if (editor.kind === "edit") {
          const goal = await editGoal(editor.goal.id, { ...fieldsForGoal, targetDate: targetDate || null });
          await onSaved("目标已更新。", goal.chapterId);
        } else {
          await createGoal({ ...fieldsForGoal, ...(targetDate ? { targetDate } : {}) });
          await onSaved("目标已创建。");
        }
      }
    } catch (caught) {
      setError(caught instanceof GoalApiError ? caught.message : "这次没有保存成功，请重试。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog ariaLabelledBy="goal-editor-heading" busy={saving} onClose={onClose}>
      <form className="task-form" onSubmit={submit}>
        <h2 id="goal-editor-heading">
          {editor.kind === "chapter" ? "新建章节" : null}
          {editor.kind === "create" ? `为「${editor.chapter.title}」新增目标` : null}
          {editing ? `编辑「${editing.title}」` : null}
          {archiving ? `${archiving.archivedAt ? "恢复" : "归档"}「${archiving.title}」` : null}
        </h2>
        {editor.kind === "chapter" ? (
          <>
            <label className="form-field">
              <span>领域</span>
              <select defaultValue="career" name="domain">
                {Object.entries(goalDomains).map(([id, domain]) => (
                  <option key={id} value={id}>{domain.label}</option>
                ))}
              </select>
            </label>
            <label className="form-field"><span>章节名称</span><input name="title" required /></label>
            <label className="form-field"><span>描述</span><textarea name="description" rows={3} /></label>
            <label className="form-field"><span>开始日期</span><input defaultValue={getTodayDate()} name="startedOn" required type="date" /></label>
            <label className="form-field"><span>预计结束（可选）</span><input name="endsOn" type="date" /></label>
          </>
        ) : archiving ? (
          <p className="task-state">
            {archiving.archivedAt
              ? "目标会重新出现在原章节，进度和关联任务会保留。"
              : "归档后可从归档列表恢复。目标进度、关联任务和周复盘记录会保留。"}
          </p>
        ) : (
          <>
            <label className="form-field"><span>目标</span><input defaultValue={editing?.title} name="title" required /></label>
            {editing ? (
              <label className="form-field">
                <span>章节</span>
                <select defaultValue={editing.chapterId} name="chapterId">
                  {chapters
                    .filter((chapter) => chapter.status === "active" || chapter.id === editing.chapterId)
                    .map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
                </select>
              </label>
            ) : null}
            <label className="form-field"><span>定义</span><textarea defaultValue={editing?.definition} name="definition" rows={3} /></label>
            <label className="form-field">
              <span>如何衡量</span>
              <input
                aria-describedby={editing?.metricLocked ? "goal-metric-lock" : undefined}
                defaultValue={editing?.metric}
                name="metric"
                placeholder="例如：发布篇数"
                readOnly={editing?.metricLocked}
                required
              />
            </label>
            {editing?.metricLocked ? (
              <p className="task-state goal-form-note" id="goal-metric-lock">
                已有进度，保留当前衡量方式以便比较历史记录。
              </p>
            ) : null}
            <label className="form-field">
              <span>目标数值</span>
              <input defaultValue={editing?.targetValue} max={1_000_000} min={1} name="targetValue" required type="number" />
            </label>
            <label className="form-field">
              <span>期限（可选）</span>
              <input defaultValue={editing?.targetDate ?? ""} name="targetDate" type="date" />
            </label>
          </>
        )}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <footer className="composer-actions">
          <button className="text-button" disabled={saving} onClick={onClose} type="button">取消</button>
          <button className="primary-button" disabled={saving} type="submit">
            {saving
              ? "正在保存…"
              : editor.kind === "chapter"
                ? "保存章节"
                : archiving
                  ? (archiving.archivedAt ? "确认恢复" : "确认归档")
                  : "保存目标"}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}
