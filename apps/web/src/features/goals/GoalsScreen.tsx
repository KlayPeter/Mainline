import { Archive, ArrowCounterClockwise, BookOpen, Briefcase, CaretRight, Flag, Heart, LinkSimple, PencilSimple, Plus, Sparkle, Sun } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import type { Chapter, Goal, GoalMapResponse, LifeDomain } from "@mainline/contracts";

import { useDialogFocus } from "../daily/use-dialog-focus";
import { getTodayDate } from "../tasks/task-presentation";
import { createChapter, createGoal, editGoal, fetchGoalMap, GoalApiError, setGoalArchived, updateGoalProgress } from "./api";
import district from "../avatar/assets/district-map.webp";
import "./goals-design.css";

const domains = {
  career: { label: "职业", icon: Briefcase },
  learning: { label: "学习", icon: BookOpen },
  creation: { label: "创作", icon: Sparkle },
  health: { label: "健康", icon: Heart },
  life: { label: "生活", icon: Sun },
};

const goalStatusLabels: Record<Goal["status"], string> = {
  active: "进行中",
  achieved: "已达成",
  paused: "已暂停",
  abandoned: "已放弃",
};

type Editor =
  | { kind: "chapter" }
  | { kind: "create"; chapter: Chapter }
  | { kind: "edit" | "archive"; goal: Goal };

function GoalMapEditor({ chapters, editor, onClose, onSaved }: {
  chapters: Chapter[];
  editor: Editor;
  onClose(): void;
  onSaved(message: string, chapterId?: string): Promise<void>;
}) {
  const editing = editor.kind === "edit" ? editor.goal : undefined;
  const archiving = editor.kind === "archive" ? editor.goal : undefined;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useDialogFocus<HTMLElement>();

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
    <div className="composer-backdrop">
      <section
        aria-labelledby="goal-editor-heading"
        aria-modal="true"
        className="task-composer"
        onKeyDown={(event) => { if (event.key === "Escape" && !saving) onClose(); }}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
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
                  {Object.entries(domains).map(([id, domain]) => <option key={id} value={id}>{domain.label}</option>)}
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
              <label className="form-field"><span>目标</span><input name="title" defaultValue={editing?.title} required /></label>
              {editing ? (
                <label className="form-field">
                  <span>章节</span>
                  <select name="chapterId" defaultValue={editing.chapterId}>
                    {chapters.filter((chapter) => chapter.status === "active" || chapter.id === editing.chapterId)
                      .map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
                  </select>
                </label>
              ) : null}
              <label className="form-field"><span>定义</span><textarea name="definition" defaultValue={editing?.definition} rows={3} /></label>
              <label className="form-field">
                <span>如何衡量</span>
                <input
                  name="metric" defaultValue={editing?.metric} placeholder="例如：发布篇数" readOnly={editing?.metricLocked} required
                  aria-describedby={editing?.metricLocked ? "goal-metric-lock" : undefined}
                />
              </label>
              {editing?.metricLocked ? <p className="task-state goal-form-note" id="goal-metric-lock">已有进度，保留当前衡量方式以便比较历史记录。</p> : null}
              <label className="form-field"><span>目标数值</span><input max={1_000_000} min={1} name="targetValue" defaultValue={editing?.targetValue} required type="number" /></label>
              <label className="form-field"><span>期限（可选）</span><input name="targetDate" defaultValue={editing?.targetDate ?? ""} type="date" /></label>
            </>
          )}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <footer className="composer-actions">
            <button className="text-button" disabled={saving} onClick={onClose} type="button">取消</button>
            <button className="primary-button" disabled={saving} type="submit">
              {saving ? "正在保存…" : editor.kind === "chapter" ? "保存章节" : archiving ? (archiving.archivedAt ? "确认恢复" : "确认归档") : "保存目标"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export function GoalsScreen() {
  const [data, setData] = useState<GoalMapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [chapterId, setChapterId] = useState<string | undefined>();
  const currentFilter = useRef<HTMLButtonElement>(null);
  const archiveFilter = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await fetchGoalMap());
    } catch (caught) {
      setError(caught instanceof GoalApiError ? caught.message : "目标暂时无法读取。");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function saveProgress(goal: Goal, input: HTMLInputElement) {
    const value = input.valueAsNumber;
    if (!input.validity.valid || !Number.isFinite(value)) {
      input.value = String(goal.currentValue);
      return;
    }
    if (value === goal.currentValue) return;

    input.readOnly = true;
    setError(null);
    try {
      const updated = await updateGoalProgress(goal.id, value);
      setData((map) => map && {
        ...map,
        chapters: map.chapters.map((chapter) => chapter.id === updated.chapterId
          ? { ...chapter, goals: chapter.goals.map((item) => item.id === updated.id ? updated : item) }
          : chapter),
      });
    } catch (caught) {
      input.value = String(goal.currentValue);
      setError(caught instanceof GoalApiError ? caught.message : "进度没有更新成功。");
    } finally {
      input.readOnly = false;
    }
  }

  const chapters = data?.chapters ?? [];
  const goals = chapters.flatMap((chapter) => chapter.goals);
  const activeGoals = goals.filter((goal) => goal.status === "active" && !goal.archivedAt).length;
  const archivedGoals = goals.filter((goal) => goal.archivedAt).length;
  const visibleChapters = chapters
    .map((chapter) => ({ ...chapter, goals: chapter.goals.filter((goal) => Boolean(goal.archivedAt) === showArchived) }))
    .filter((chapter) => !showArchived || chapter.goals.length > 0);
  const selected = visibleChapters.find((chapter) => chapter.id === chapterId) ?? visibleChapters[0];

  function openEditor(next: Editor) {
    setNotice("");
    setEditor(next);
  }

  return (
    <section aria-labelledby="goals-heading" className="goals-view">
      <header className="goal-map-banner">
        <img alt="" className="goal-map-banner__art" decoding="async" height={380} src={district} width={1140} />
        <div className="goal-map-banner__copy">
          <h1 id="goals-heading">人生地图</h1>
          {data ? (
            <dl className="goal-map-banner__totals">
              <div><dt>章节</dt><dd>{chapters.length}</dd></div>
              <div><dt>进行中目标</dt><dd>{activeGoals}</dd></div>
            </dl>
          ) : null}
        </div>
        <button className="primary-button primary-button--compact" onClick={() => openEditor({ kind: "chapter" })} type="button">
          <Plus aria-hidden="true" size={18} /> 新章节
        </button>
      </header>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {notice ? <p className="task-feedback" role="status">{notice}</p> : null}
      {!data && !error ? <p className="task-state" role="status">正在读取章节…</p> : null}
      {!data && error ? <button className="text-button" onClick={() => void load()} type="button">重新读取</button> : null}
      {data && !chapters.length ? (
        <div className="goal-map-empty">
          <Flag aria-hidden="true" size={26} />
          <div><h2>还没有章节</h2><p>创建一个章节，就能把相关目标放在一起追踪。</p></div>
        </div>
      ) : null}

      {chapters.length ? (
        <div className="goal-map-workspace">
          <aside aria-label="选择章节和目标范围" className="goal-map-rail">
            <div className="goal-map-filters" role="group" aria-label="目标列表">
              <button aria-pressed={!showArchived} className="text-button" onClick={() => setShowArchived(false)} ref={currentFilter} type="button">
                当前目标
              </button>
              <button aria-pressed={showArchived} className="text-button" onClick={() => setShowArchived(true)} ref={archiveFilter} type="button">
                <Archive aria-hidden="true" size={16} /> 归档（{archivedGoals}）
              </button>
            </div>
            {selected ? (
              <>
                <div aria-label="章节" className="goal-map-chapter-list" role="group">
                  {visibleChapters.map((chapter) => {
                    const { icon: DomainIcon, label } = domains[chapter.domain];
                    return (
                      <button
                        aria-pressed={selected.id === chapter.id}
                        className="goal-map-chapter-link"
                        key={chapter.id}
                        onClick={() => setChapterId(chapter.id)}
                        type="button"
                      >
                        <DomainIcon aria-hidden="true" size={21} />
                        <span>
                          <strong>{chapter.title}</strong>
                          <small>{label} · {chapter.goals.length} 项目标</small>
                        </span>
                        <CaretRight aria-hidden="true" className="goal-map-chapter-link__caret" size={14} />
                      </button>
                    );
                  })}
                </div>
                <label className="goal-map-chapter-picker">
                  <span>章节</span>
                  <select value={selected.id} onChange={(event) => setChapterId(event.currentTarget.value)}>
                    {visibleChapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
                  </select>
                </label>
              </>
            ) : null}
          </aside>
          {selected ? (
            <article aria-labelledby="selected-chapter-heading" className="goal-map-chapter" key={selected.id}>
              <header className="goal-map-chapter__header">
                <div>
                  <p>{domains[selected.domain].label} · {selected.status === "active" ? "进行中" : "已归档"}</p>
                  <h2 id="selected-chapter-heading">{selected.title}</h2>
                </div>
                {!showArchived ? (
                  <button className="text-button goal-map-chapter__add" onClick={() => openEditor({ kind: "create", chapter: selected })} type="button">
                    <Plus aria-hidden="true" size={16} /> 新增目标
                  </button>
                ) : null}
              </header>
              {selected.description ? <p className="goal-map-chapter__description">{selected.description}</p> : null}
              {selected.goals.length ? (
                <ul className="goal-map-chapter__goals">
                  {selected.goals.map((goal) => (
                    <li className="goal-map-milestone" key={goal.id}>
                      <div className="goal-map-milestone__title">
                        <h3>{goal.title}</h3>
                        <span data-status={goal.archivedAt ? "archived" : goal.status}>{goal.archivedAt ? "已归档" : goalStatusLabels[goal.status]}</span>
                      </div>
                      {goal.definition ? <p className="goal-map-milestone__definition">{goal.definition}</p> : null}
                      <div className="goal-map-milestone__layout">
                        <div>
                          <div className="goal-map-milestone__progress">
                            <div className="goal-map-milestone__measure">
                              <span>{goal.currentValue} / {goal.targetValue} {goal.metric}</span>
                              <progress aria-label={`${goal.title}进度`} max={goal.targetValue} value={goal.currentValue} />
                            </div>
                            {goal.status === "active" && !goal.archivedAt ? (
                              <input
                                aria-label={`更新${goal.title}进度`}
                                defaultValue={goal.currentValue}
                                key={goal.currentValue}
                                max={1_000_000}
                                min={0}
                                onBlur={(event) => void saveProgress(goal, event.currentTarget)}
                                onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
                                type="number"
                              />
                            ) : null}
                          </div>
                          <div className="goal-map-milestone__details">
                            {goal.linkedTaskCount > 0 ? <span><LinkSimple aria-hidden="true" size={13} /> {goal.linkedTaskCount} 项任务</span> : null}
                            {goal.targetDate ? <time dateTime={goal.targetDate}>期限 {goal.targetDate}</time> : null}
                          </div>
                        </div>
                        <div className="goal-map-milestone__actions">
                          {!goal.archivedAt ? (
                            <button
                              aria-label={`编辑${goal.title}`}
                              className="text-button"
                              onClick={() => openEditor({ kind: "edit", goal })}
                              type="button"
                            >
                              <PencilSimple aria-hidden="true" size={16} /> 编辑
                            </button>
                          ) : null}
                          <button
                            aria-label={`${goal.archivedAt ? "恢复" : "归档"}${goal.title}`}
                            className="text-button"
                            onClick={() => openEditor({ kind: "archive", goal })}
                            type="button"
                          >
                            {goal.archivedAt
                              ? <><ArrowCounterClockwise aria-hidden="true" size={16} /> 恢复</>
                              : <><Archive aria-hidden="true" size={16} /> 归档</>}
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="goal-map-chapter__empty">这一章还没有目标。</p>}
            </article>
          ) : (
            <div className="goal-map-empty">
              <Archive aria-hidden="true" size={26} />
              <div><h2>暂无归档目标</h2><p>归档的目标会保留在这里，可以随时恢复。</p></div>
            </div>
          )}
        </div>
      ) : null}

      {editor ? (
        <GoalMapEditor
          chapters={chapters}
          editor={editor}
          onClose={() => setEditor(null)}
          onSaved={async (message, savedChapterId) => {
            setEditor(null);
            setNotice(message);
            if (savedChapterId) setChapterId(savedChapterId);
            if (editor.kind === "chapter") setShowArchived(false);
            await load();
            if (editor.kind === "archive") {
              requestAnimationFrame(() => (showArchived ? archiveFilter : currentFilter).current?.focus());
            }
          }}
        />
      ) : null}
    </section>
  );
}
