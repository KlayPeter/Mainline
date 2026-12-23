import { ArrowRight, ArrowUUpLeft } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { TaskCarryoverResponse } from "@mainline/contracts";

import { carryoverTasks, fetchCarryover, TaskApiError } from "./api";
import { getStatusLabel } from "./task-presentation";
import "./task-carryover.css";

interface TaskCarryoverPanelProps {
  date: string;
  hasTodayMain: boolean;
  onMoved(message: string): Promise<void>;
}

export function TaskCarryoverPanel({ date, hasTodayMain, onMoved }: TaskCarryoverPanelProps) {
  const [preview, setPreview] = useState<TaskCarryoverResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCarryover(date, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setPreview(next);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setError(error instanceof TaskApiError ? error.message : "昨天的安排暂时无法读取。");
        }
      });

    return () => controller.abort();
  }, [date, retry]);

  async function move() {
    setSaving(true);
    setError(null);
    try {
      const result = await carryoverTasks(date);
      setPreview(null);
      const count = result.tasks.length;
      const mainNote = result.mainBecomesSide ? " 昨天的主线已改为支线。" : "";
      await onMoved(count ? `已把 ${count} 项任务接到今天。${mainNote}` : "昨天的任务已处理，无需重复接续。");
    } catch (error) {
      setError(error instanceof TaskApiError ? error.message : "暂时无法接续任务，请重试。");
    } finally {
      setSaving(false);
    }
  }

  const tasks = preview?.tasks ?? [];
  if (!tasks.length && !error) return null;
  const mainBecomesSide = hasTodayMain && tasks.some((task) => task.lane === "main");

  return (
    <section aria-labelledby="carryover-title" className="task-carryover">
      <h2 id="carryover-title"><ArrowUUpLeft aria-hidden="true" size={18} /> 昨天未完成</h2>
      {tasks.length ? (
        <>
          <ul className="task-carryover__list">
            {tasks.slice(0, 3).map((task) => (
              <li key={task.id}>
                <span>{task.title}</span>
                <small>{task.status === "in_progress" ? "仍在计时" : getStatusLabel(task.status)}</small>
              </li>
            ))}
          </ul>
          {tasks.length > 3 ? <p className="task-carryover__note">另有 {tasks.length - 3} 项待接续。</p> : null}
          {mainBecomesSide ? <p className="task-carryover__note">今天已有主线，昨天的主线会接为支线。</p> : null}
          <button className="text-button task-carryover__action" disabled={saving} onClick={() => void move()} type="button">
            {saving ? "正在接续…" : "全部接到今天"}
            <ArrowRight aria-hidden="true" size={16} />
          </button>
        </>
      ) : (
        <button className="text-button task-carryover__action" onClick={() => { setError(null); setRetry((attempt) => attempt + 1); }} type="button">
          重新读取
        </button>
      )}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </section>
  );
}
