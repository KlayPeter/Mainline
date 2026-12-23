import { BookOpen, Briefcase, Flag, Heart, LinkSimple, Plus, Sparkle, Sun } from "@phosphor-icons/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { Chapter, Goal, GoalMapResponse, LifeDomain } from "@mainline/contracts";

import { useDialogFocus } from "../daily/use-dialog-focus";
import { getTodayDate } from "../tasks/task-presentation";
import { createChapter, createGoal, fetchGoalMap, GoalApiError, updateGoalProgress } from "./api";
import landscape from "./assets/weber-wooded-landscape-1854.webp";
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

type Editor = "chapter" | Chapter;

function GoalMapEditor({ editor, onClose, onSaved }: {
  editor: Editor;
  onClose(): void;
  onSaved(): Promise<void>;
}) {
  const isChapter = editor === "chapter";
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
      if (isChapter) {
        await createChapter({
          domain: fields.get("domain") as LifeDomain,
          title: String(fields.get("title")),
          description: String(fields.get("description")),
          startedOn: String(fields.get("startedOn")),
          ...(fields.get("endsOn") ? { endsOn: String(fields.get("endsOn")) } : {}),
        });
      } else {
        await createGoal({
          chapterId: editor.id,
          title: String(fields.get("title")),
          definition: String(fields.get("definition")),
          metric: String(fields.get("metric")),
          targetValue: Number(fields.get("targetValue")),
          ...(fields.get("targetDate") ? { targetDate: String(fields.get("targetDate")) } : {}),
        });
      }
      await onSaved();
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
          <h2 id="goal-editor-heading">{isChapter ? "新建章节" : `为「${editor.title}」新增目标`}</h2>
          {isChapter ? (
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
          ) : (
            <>
              <label className="form-field"><span>目标</span><input name="title" required /></label>
              <label className="form-field"><span>定义</span><textarea name="definition" rows={3} /></label>
              <label className="form-field"><span>如何衡量</span><input name="metric" placeholder="例如：发布篇数" required /></label>
              <label className="form-field"><span>目标数值</span><input min={1} name="targetValue" required type="number" /></label>
              <label className="form-field"><span>期限（可选）</span><input name="targetDate" type="date" /></label>
            </>
          )}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <footer className="composer-actions">
            <button className="text-button" disabled={saving} onClick={onClose} type="button">取消</button>
            <button className="primary-button" disabled={saving} type="submit">
              {saving ? "正在保存…" : isChapter ? "保存章节" : "保存目标"}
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
  const [editor, setEditor] = useState<Editor | null>(null);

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
  const activeGoals = chapters.flatMap((chapter) => chapter.goals).filter((goal) => goal.status === "active").length;

  return (
    <section aria-labelledby="goals-heading" className="goals-view">
      <header className="goal-map-banner">
        <div className="goal-map-banner__copy">
          <h1 id="goals-heading">人生地图</h1>
          <p>把长期目标归入不同章节，逐步累积进展。</p>
          <button className="primary-button primary-button--compact" onClick={() => setEditor("chapter")} type="button">
            <Plus aria-hidden="true" size={18} /> 新章节
          </button>
          {data ? (
            <dl className="goal-map-banner__totals">
              <div><dt>章节</dt><dd>{chapters.length}</dd></div>
              <div><dt>进行中目标</dt><dd>{activeGoals}</dd></div>
            </dl>
          ) : null}
        </div>
        <figure className="goal-map-banner__art">
          <img alt="树林中的小径通往远处的湖和山" decoding="async" height={402} src={landscape} width={599} />
          <figcaption>Paul Weber · 1854</figcaption>
        </figure>
      </header>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {!data && !error ? <p className="task-state" role="status">正在读取章节…</p> : null}
      {!data && error ? <button className="text-button" onClick={() => void load()} type="button">重新读取</button> : null}
      {data && !chapters.length ? (
        <div className="goal-map-empty">
          <Flag aria-hidden="true" size={26} />
          <div><h2>还没有章节</h2><p>创建一个章节，就能把相关目标放在一起追踪。</p></div>
        </div>
      ) : null}

      {chapters.length ? (
        <div className="goal-map-chapters">
          {chapters.map((chapter) => {
            const { icon: DomainIcon, label } = domains[chapter.domain];

            return (
              <article className="goal-map-chapter" data-domain={chapter.domain} key={chapter.id}>
                <div className="goal-map-chapter__identity">
                  <span aria-hidden="true" className="goal-map-chapter__icon"><DomainIcon size={22} weight="duotone" /></span>
                  <div>
                    <p>{label} · {chapter.status === "active" ? "进行中" : "已归档"}</p>
                    <h2>{chapter.title}</h2>
                  </div>
                </div>
                {chapter.description ? <p className="goal-map-chapter__description">{chapter.description}</p> : null}
                <div className="goal-map-chapter__goals">
                  {chapter.goals.map((goal) => (
                    <div className="goal-map-milestone" key={goal.id}>
                      <div className="goal-map-milestone__title">
                        <h3>{goal.title}</h3>
                        <span>{goalStatusLabels[goal.status]}</span>
                      </div>
                      {goal.definition ? <p className="goal-map-milestone__definition">{goal.definition}</p> : null}
                      <div className="goal-map-milestone__progress">
                        <div className="goal-map-milestone__measure">
                          <span>{goal.currentValue} / {goal.targetValue} {goal.metric}</span>
                          <progress aria-label={`${goal.title}进度`} max={goal.targetValue} value={goal.currentValue} />
                        </div>
                        {goal.status === "active" ? (
                          <input
                            aria-label={`更新${goal.title}进度`}
                            defaultValue={goal.currentValue}
                            key={goal.currentValue}
                            max={1_000_000}
                            min={0}
                            onBlur={(event) => void saveProgress(goal, event.currentTarget)}
                            type="number"
                          />
                        ) : null}
                      </div>
                      <div className="goal-map-milestone__details">
                        {goal.linkedTaskCount > 0 ? <span><LinkSimple aria-hidden="true" size={13} /> {goal.linkedTaskCount} 项任务</span> : null}
                        {goal.targetDate ? <time dateTime={goal.targetDate}>期限 {goal.targetDate}</time> : null}
                      </div>
                    </div>
                  ))}
                </div>
                <button className="text-button goal-map-chapter__add" onClick={() => setEditor(chapter)} type="button">
                  <Plus aria-hidden="true" size={16} /> 新增目标
                </button>
              </article>
            );
          })}
        </div>
      ) : null}

      {editor ? (
        <GoalMapEditor
          editor={editor}
          onClose={() => setEditor(null)}
          onSaved={async () => { setEditor(null); await load(); }}
        />
      ) : null}
    </section>
  );
}
