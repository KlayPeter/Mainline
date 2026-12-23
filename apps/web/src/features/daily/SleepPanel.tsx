import { Clock, Moon, WarningCircle, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { DayState, Task } from "@mainline/contracts";

import { closeDay, DailyApiError, extendDay } from "./api";
import { formatClockTime } from "./daily-presentation";
import { useDialogFocus } from "./use-dialog-focus";

interface SleepPanelProps {
  activityTasks?: readonly Task[];
  state: DayState;
  tasks: Task[];
  onClose(): void;
  onChanged(): Promise<void> | void;
  onMessage(message: string): void;
}

type LeaveMode = "leave" | "sick_leave";

export function SleepPanel({ activityTasks = [], state, tasks, onClose, onChanged, onMessage }: SleepPanelProps) {
  const [mode, setMode] = useState<LeaveMode | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useDialogFocus<HTMLElement>();

  const missed = tasks.filter((task) => task.status !== "completed");
  const ordinary = activityTasks.filter((task) => task.kind !== "daily" && task.scheduledDate === state.date);
  const completed = ordinary.filter((task) => task.status === "completed").length;
  const missedRequired = Math.max(0, state.requiredTotal - state.requiredCompleted);
  const cost = Math.min(6, missedRequired * 2);
  const leaveExhausted = state.leaveDaysUsed >= state.leaveDaysLimit;
  const atLatest = state.extensionCount >= 4;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  async function run(action: () => Promise<DayState>, successMessage: (next: DayState) => string) {
    setBusy(true);
    setError(null);

    try {
      const next = await action();
      await onChanged();
      onMessage(successMessage(next));
      onClose();
    } catch (caught) {
      setError(caught instanceof DailyApiError ? caught.message : "这次操作没有完成，请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  function handleExtend() {
    void run(
      () => extendDay(state.date),
      (next) => `已延长到 ${formatClockTime(next.closeDueAt)} 自动结算。`,
    );
  }

  function handleSleep() {
    void run(
      () => closeDay(state.date, { mode: "sleep" }),
      (next) => `今天已结算，日常完成 ${next.dailyCompleted}/${next.dailyTotal}，心情 ${next.mood}。5 分钟内可以撤销。`,
    );
  }

  function handleLeave() {
    const trimmed = reason.trim();

    if (!trimmed) {
      setError("写一句原因，之后自己知道为什么请假。");
      return;
    }

    if (!mode) {
      return;
    }

    void run(
      () => closeDay(state.date, { mode, reason: trimmed }),
      (next) => (mode === "leave" ? `已请假。今天不扣心情，心情 ${next.mood}。` : `已记病假。今天不扣心情，心情 ${next.mood}。`),
    );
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
        aria-labelledby="sleep-title"
        aria-modal="true"
        className="sleep-sheet"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="sleep-sheet__header">
          <div>
            <p className="section-kicker">{mode ? "请假" : "睡前收尾"}</p>
            <h2 id="sleep-title">
              {mode === "leave" ? "今晚先请假" : mode === "sick_leave" ? "今晚算病假" : "准备睡了？"}
            </h2>
          </div>
          <button aria-label="关闭睡前结算" className="icon-button" disabled={busy} onClick={onClose} type="button">
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {error ? <p className="form-error" role="alert">{error}</p> : null}

        {mode ? (
          <div className="sleep-leave">
            <label className="form-field">
              <span>原因</span>
              <textarea
                autoFocus
                maxLength={200}
                onChange={(event) => setReason(event.target.value)}
                placeholder={mode === "leave" ? "例如：出差，酒店不方便做这些日常。" : "例如：发烧，今天先休息。"}
                rows={3}
                value={reason}
              />
            </label>
            <p className="sleep-note">
              {mode === "leave"
                ? `本月已用 ${state.leaveDaysUsed}/${state.leaveDaysLimit} 天。请假不扣心情，完成的部分照常算。`
                : "病假不占每月额度，也不扣心情。按真实情况写一句就好。"}
            </p>
            <footer className="sleep-actions">
              <button className="text-button" disabled={busy} onClick={() => { setMode(null); setError(null); }} type="button">
                返回
              </button>
              <button className="primary-button" disabled={busy} onClick={handleLeave} type="button">
                {busy ? "正在结算" : mode === "leave" ? "确认请假" : "确认病假"}
              </button>
            </footer>
          </div>
        ) : (
          <>
            <div className="sleep-summary">
              <div className="sleep-summary__count">
                <strong>{state.dailyCompleted}/{state.dailyTotal}</strong>
                <span>日常完成</span>
              </div>
              <div className="sleep-summary__meta">
                <span>心情 {state.mood}</span>
                <span>最晚 {formatClockTime(state.closeDueAt)} 自动结算</span>
                {ordinary.length > 0 ? (
                  <span>主线和支线 · 已完成 {completed} 项 · 未完成 {ordinary.length - completed} 项</span>
                ) : null}
                {ordinary.some((task) => task.status === "in_progress") ? (
                  <span>结算时会暂停进行中的专注。</span>
                ) : null}
              </div>
            </div>

            {missed.length ? (
              <div className="sleep-missed">
                <p className="sleep-missed__title">
                  <WarningCircle size={18} aria-hidden="true" />
                  还没完成的日常
                </p>
                <ul>
                  {missed.map((task) => (
                    <li key={task.id}>
                      {task.title}
                      {task.dailyRequired ? null : <span className="sleep-optional">（可选）</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="sleep-all-done">{state.dailyTotal > 0 ? "今天的日常都完成了。" : "今天没有安排日常。"}</p>
            )}

            {missedRequired > 0 ? (
              <p className="sleep-cost">
                现在睡，这 {missedRequired} 项必做会记漏做，心情 -{cost}。
              </p>
            ) : null}

            <div className="sleep-actions">
              <button className="small-action" disabled={busy || atLatest} onClick={handleExtend} type="button">
                <Clock size={16} aria-hidden="true" />
                {atLatest ? "已到最晚 02:00" : "再等 30 分钟"}
              </button>
              <button
                className="text-button"
                disabled={busy || leaveExhausted}
                onClick={() => { setMode("leave"); setError(null); }}
                type="button"
              >
                {leaveExhausted ? "本月请假已用完" : "今晚请假"}
              </button>
              <button
                className="text-button"
                disabled={busy}
                onClick={() => { setMode("sick_leave"); setError(null); }}
                type="button"
              >
                病假
              </button>
            </div>

            <button className="primary-button sleep-confirm" disabled={busy} onClick={handleSleep} type="button">
              <Moon size={18} weight="fill" aria-hidden="true" />
              {busy ? "正在结算" : "确认睡觉"}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
