import { ArrowRight } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { Task, TaskCarryoverResponse } from "@mainline/contracts";

import { GameIcon } from "../../components/GameIcon";
import { carryoverTasks, fetchCarryover, TaskApiError } from "./api";
import { shiftDate } from "./components/DateSwitcher";
import { getStatusLabel } from "./task-presentation";
import "./task-carryover.css";

interface TaskCarryoverPanelProps {
  date: string;
  hasTodayMain: boolean;
  onMarkIncomplete?(task: Task): void;
  onMoved(message: string): Promise<void>;
}

function formatOriginDate(taskDate: string, todayDate: string): string {
  if (taskDate === shiftDate(todayDate, -1)) {
    return "昨天";
  }

  return taskDate.slice(5);
}

export function TaskCarryoverPanel({ date, hasTodayMain, onMarkIncomplete, onMoved }: TaskCarryoverPanelProps) {
  const [preview, setPreview] = useState<TaskCarryoverResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCarryover(date, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setPreview(next);
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setError(caught instanceof TaskApiError ? caught.message : "往日的安排暂时无法读取。");
        }
      });

    return () => controller.abort();
  }, [date, retry]);

  async function moveAll() {
    setSaving(true);
    setError(null);
    try {
      const result = await carryoverTasks(date);
      setPreview(null);
      const count = result.tasks.length;
      const mainNote = result.mainBecomesSide ? " 昨天的主线已改为支线。" : "";
      await onMoved(count ? `已把 ${count} 项任务接到今天。${mainNote}` : "往日任务已处理，无需重复接续。");
    } catch (caught) {
      setError(caught instanceof TaskApiError ? caught.message : "暂时无法接续任务，请重试。");
    } finally {
      setSaving(false);
    }
  }

  async function moveSingle(task: Task, targetDate?: string) {
    setSaving(true);
    setError(null);
    try {
      const result = await carryoverTasks(date, {
        taskIds: [task.id],
        ...(targetDate ? { targetDate } : {}),
      });
      setPreview((current) => {
        if (!current) return null;
        const remaining = current.tasks.filter((item) => item.id !== task.id);
        return remaining.length ? { ...current, tasks: remaining } : null;
      });
      const mainNote = result.mainBecomesSide ? " 已转为支线。" : "";
      const destination = targetDate ? `已改期到 ${targetDate}：${task.title}。` : `已接到今天：${task.title}。`;
      await onMoved(`${destination}${mainNote}`);
    } catch (caught) {
      setError(caught instanceof TaskApiError ? caught.message : "这条任务暂时无法调整，请重试。");
    } finally {
      setSaving(false);
    }
  }

  const tasks = preview?.tasks ?? [];
  if (!tasks.length && !error) return null;

  const yesterday = shiftDate(date, -1);
  const hasOlderTasks = tasks.some((task) => task.scheduledDate < yesterday);
  const mainCount = tasks.filter((task) => task.lane === "main").length;
  const mainBecomesSide = (hasTodayMain && mainCount > 0) || mainCount > 1;
  const visibleTasks = expanded ? tasks : tasks.slice(0, 4);
  const tomorrow = shiftDate(date, 1);

  return (
    <section aria-labelledby="carryover-title" className="task-carryover">
      <div className="task-carryover__header">
        <h2 id="carryover-title">
          <GameIcon name="scroll-unfurled" size={19} tone="sunset" />
          {hasOlderTasks ? "往日未完成" : "昨天未完成"}
        </h2>
        {tasks.length ? <span className="task-carryover__count">{tasks.length} 项</span> : null}
      </div>
      {tasks.length ? (
        <>
          <ul className="task-carryover__list">
            {visibleTasks.map((task) => (
              <li className="task-carryover__item" key={task.id}>
                <div className="task-carryover__row">
                  <span className="task-carryover__title">{task.title}</span>
                  <small className="task-carryover__meta">
                    {formatOriginDate(task.scheduledDate, date)} · {task.status === "in_progress" ? "仍在计时" : getStatusLabel(task.status)}
                  </small>
                </div>
                <div className="task-carryover__item-actions">
                  <button
                    aria-label={`接到今天：${task.title}`}
                    className="task-carryover__mini"
                    disabled={saving}
                    onClick={() => void moveSingle(task)}
                    type="button"
                  >
                    接到今天
                  </button>
                  <button
                    aria-label={`改到明天：${task.title}`}
                    className="task-carryover__mini"
                    disabled={saving}
                    onClick={() => void moveSingle(task, tomorrow)}
                    type="button"
                  >
                    改到明天
                  </button>
                  {onMarkIncomplete ? (
                    <button
                      aria-label={`未完成结算：${task.title}`}
                      className="task-carryover__mini task-carryover__mini--muted"
                      disabled={saving}
                      onClick={() => onMarkIncomplete(task)}
                      type="button"
                    >
                      未完成结算
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {tasks.length > 4 ? (
            <button
              className="text-button task-carryover__toggle"
              onClick={() => setExpanded((current) => !current)}
              type="button"
            >
              {expanded ? "收起列表" : `展开其余 ${tasks.length - 4} 项`}
            </button>
          ) : null}
          {mainBecomesSide ? (
            <p className="task-carryover__note">
              {hasTodayMain ? "今天已有主线，昨天的主线会接为支线。" : "多条未完成主线仅保留最近一条为主线，其余自动转为支线。"}
            </p>
          ) : null}
          <button className="text-button task-carryover__action" disabled={saving} onClick={() => void moveAll()} type="button">
            {saving ? "正在接续…" : "全部接到今天"}
            <ArrowRight aria-hidden="true" size={16} />
          </button>
        </>
      ) : (
        <button
          className="text-button task-carryover__action"
          onClick={() => {
            setError(null);
            setRetry((attempt) => attempt + 1);
          }}
          type="button"
        >
          重新读取
        </button>
      )}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </section>
  );
}
