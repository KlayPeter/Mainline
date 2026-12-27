import { Plus } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Goal, GoalMapResponse } from "@mainline/contracts";

import { FeedbackBanner } from "../../components/FeedbackBanner";
import { GameIcon } from "../../components/GameIcon";
import { useTilt3D } from "../../components/use-tilt-3d";
import district from "../avatar/assets/waterfront-map.jpg";
import { fetchGoalMap, GoalApiError, updateGoalProgress } from "./api";
import { ChapterRail } from "./components/ChapterRail";
import { goalDomains } from "./components/domains";
import { GoalEditorDialog, type GoalEditorState } from "./components/GoalEditorDialog";
import { GoalMilestoneCard } from "./components/GoalMilestoneCard";
import "./goals-design.css";

export function GoalsScreen() {
  const [data, setData] = useState<GoalMapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<GoalEditorState | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [chapterId, setChapterId] = useState<string | undefined>();
  const currentFilter = useRef<HTMLButtonElement>(null);
  const archiveFilter = useRef<HTMLButtonElement>(null);
  const bannerTilt = useTilt3D(2);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await fetchGoalMap());
    } catch (caught) {
      setError(caught instanceof GoalApiError ? caught.message : "目标暂时无法读取。");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
          ? { ...chapter, goals: chapter.goals.map((item) => (item.id === updated.id ? updated : item)) }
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

  function openEditor(next: GoalEditorState) {
    setNotice("");
    setEditor(next);
  }

  return (
    <section aria-labelledby="goals-heading" className="goals-view">
      <div className="tilt-stage-3d">
        <header
          className="goal-map-banner tilt-plane-3d"
          onMouseLeave={bannerTilt.onMouseLeave}
          onMouseMove={bannerTilt.onMouseMove}
          style={bannerTilt.style}
        >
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
      </div>

      <FeedbackBanner message={error} tone="error" />
      <FeedbackBanner message={notice || null} />
      {!data && !error ? <p className="task-state" role="status">正在读取章节…</p> : null}
      {!data && error ? <button className="text-button" onClick={() => void load()} type="button">重新读取</button> : null}
      {data && !chapters.length ? (
        <div className="goal-map-empty">
          <GameIcon name="flag-objective" size={26} tone="sunset" />
          <div><h2>还没有章节</h2><p>创建一个章节，就能把相关目标放在一起追踪。</p></div>
        </div>
      ) : null}

      {chapters.length ? (
        <div className="goal-map-workspace">
          <ChapterRail
            archivedGoals={archivedGoals}
            archiveFilterRef={archiveFilter}
            currentFilterRef={currentFilter}
            onSelectChapter={setChapterId}
            onShowArchivedChange={setShowArchived}
            selected={selected}
            showArchived={showArchived}
            visibleChapters={visibleChapters}
          />
          {selected ? (
            <article aria-labelledby="selected-chapter-heading" className="goal-map-chapter" key={selected.id}>
              <header className="goal-map-chapter__header">
                <div>
                  <p>{goalDomains[selected.domain].label} · {selected.status === "active" ? "进行中" : "已归档"}</p>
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
                    <GoalMilestoneCard
                      goal={goal}
                      key={goal.id}
                      onArchive={(item) => openEditor({ kind: "archive", goal: item })}
                      onEdit={(item) => openEditor({ kind: "edit", goal: item })}
                      onSaveProgress={(item, input) => void saveProgress(item, input)}
                    />
                  ))}
                </ul>
              ) : <p className="goal-map-chapter__empty">这一章还没有目标。</p>}
            </article>
          ) : (
            <div className="goal-map-empty">
              <GameIcon name="treasure-map" size={26} tone="cyan" />
              <div><h2>暂无归档目标</h2><p>归档的目标会保留在这里，可以随时恢复。</p></div>
            </div>
          )}
        </div>
      ) : null}

      {editor ? (
        <GoalEditorDialog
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
