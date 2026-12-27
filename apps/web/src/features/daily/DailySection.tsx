import {
  ArrowCounterClockwise,
  ArrowRight,
  CheckCircle,
  GearSix,
} from "@phosphor-icons/react";

import type { DayState, Task } from "@mainline/contracts";

import { GameIcon } from "../../components/GameIcon";
import { getDailyMeta, getDailyProgress } from "./daily-presentation";
import { getMoodLabel, getMoodTone } from "../stats/presentation";

interface DailySectionProps {
  dayState: DayState | null;
  isActiveDay: boolean;
  isBusy: boolean;
  tasks: Task[];
  onComplete(task: Task): void;
  onOpenSleep(): void;
  onOpenTemplates(): void;
  onUndo(): void;
}

export function DailySection({
  dayState,
  isActiveDay,
  isBusy,
  tasks,
  onComplete,
  onOpenSleep,
  onOpenTemplates,
  onUndo,
}: DailySectionProps) {
  const progress = getDailyProgress(tasks);
  const pendingRequired = progress.requiredTotal - progress.requiredCompleted;
  const isClosed = Boolean(isActiveDay && dayState?.closed);
  const canClose = Boolean(isActiveDay && dayState && !dayState.closed);
  const percent = progress.total === 0 ? 0 : Math.round((progress.completed / progress.total) * 100);
  const mood = dayState?.mood ?? 60;

  return (
    <section aria-labelledby="daily-heading" className="daily-section">
      <div className="section-heading daily-heading">
        <h2 id="daily-heading">
          <GameIcon name="orbital" size={20} tone="cyan" />
          日常
        </h2>
        <div className="daily-heading__side">
          {isActiveDay && dayState ? (
            <span className={`mood-chip mood-chip--${getMoodTone(mood)}`}>
              <GameIcon name="crowned-heart" size={14} tone="sunset" />
              心情 {mood} · {getMoodLabel(mood)}
            </span>
          ) : null}
          <button className="text-button daily-manage" onClick={onOpenTemplates} type="button">
            <GearSix size={16} aria-hidden="true" />
            管理
          </button>
        </div>
      </div>

      {progress.total > 0 ? (
        <div className="daily-progress-row">
          <div
            aria-label="日常完成进度"
            aria-valuemax={progress.total}
            aria-valuemin={0}
            aria-valuenow={progress.completed}
            className="daily-progress"
            role="progressbar"
          >
            <span style={{ width: `${percent}%` }} />
          </div>
          <span className="daily-progress__label">
            {progress.completed}/{progress.total}
          </span>
        </div>
      ) : null}

      {tasks.length ? (
        <ul className="daily-list">
          {tasks.map((task) => {
            const completed = task.status === "completed";
            const missed = task.status === "incomplete";
            const disabled = isBusy || isClosed || completed || missed;
            const meta = getDailyMeta(task);

            return (
              <li
                className={`daily-row ${completed ? "daily-row--completed" : ""} ${missed ? "daily-row--missed" : ""}`}
                key={task.id}
              >
                <label className="daily-check-hit">
                  <input
                    aria-label={`完成日常：${task.title}`}
                    checked={completed}
                    className="daily-check"
                    disabled={disabled}
                    onChange={() => onComplete(task)}
                    type="checkbox"
                  />
                </label>
                <div className="daily-row__body">
                  <p className="daily-row__title">{task.title}</p>
                  {meta.length ? <p className="daily-row__meta">{meta.join(" · ")}</p> : null}
                  {task.instantReward ? (
                    <p className="daily-row__reward">
                      <GameIcon name="present" size={13} tone="gold" />
                      完成后：{task.instantReward}
                    </p>
                  ) : null}
                </div>
                {completed || missed ? (
                  <span className="daily-row__state">
                    {completed ? "+2 积分" : "漏做"}
                  </span>
                ) : (
                  <span aria-hidden="true" className="daily-row__bounty">
                    <GameIcon name="coins" size={13} tone="gold" />
                    +2
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="daily-empty">
          <span className="daily-empty__icon"><GameIcon name="moon" size={20} tone="cyan" /></span>
          <p>{isActiveDay ? "还没有日常。先把每天必须做的那几件小事放进来。" : "这一天没有日常记录。"}</p>
          {isActiveDay ? (
            <button className="text-button" onClick={onOpenTemplates} type="button">
              添加第一条日常
            </button>
          ) : null}
        </div>
      )}

      {!isClosed && progress.total > 0 ? (
        <p className="daily-hint">
          必做 {progress.requiredCompleted}/{progress.requiredTotal}
          {pendingRequired > 0 ? ` · 还差 ${pendingRequired} 项` : " · 都完成了"}
          {progress.requiredTotal > 0 && pendingRequired > 0
            ? "，睡前结算会记漏做"
            : ""}
        </p>
      ) : null}

      {isClosed ? (
        <div className="day-closed-banner" role="status">
          <div className="day-closed-banner__text">
            <CheckCircle size={18} weight="fill" aria-hidden="true" />
            <div>
              <strong>今天已结算</strong>
              <span>
                {progress.completed}/{progress.total} 完成 · 心情 {mood}（{getMoodLabel(mood)}）
              </span>
            </div>
          </div>
          {dayState?.canUndo ? (
            <button className="small-action" onClick={onUndo} type="button">
              <ArrowCounterClockwise size={16} aria-hidden="true" />
              撤销
            </button>
          ) : null}
        </div>
      ) : null}

      {canClose ? (
        <button className="sleep-trigger" onClick={onOpenSleep} type="button">
          <GameIcon name="moon" size={22} tone="gold" />
          <span className="sleep-trigger__text">
            <strong>准备睡了</strong>
            <small>
              {pendingRequired > 0
                ? `还有 ${pendingRequired} 项必做没完成`
                : progress.total > 0
                  ? "必做都完成了，可以安心睡"
                  : "收尾今天，明早见"}
            </small>
          </span>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      ) : null}

      {!isClosed && isActiveDay && tasks.length === 0 ? (
        <p className="daily-hint">完成一条日常，会得到积分、经验和一点点心情。</p>
      ) : null}
    </section>
  );
}
