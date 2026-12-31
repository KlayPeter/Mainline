import { Flag, TrendUp } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { WeeklyReview } from "@mainline/contracts";

import { formatTaskDate, getStatusLabel } from "../tasks/task-presentation";
import { fetchWeeklyReview } from "./api";
import "./weekly-review.css";

type ReviewState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; review: WeeklyReview };

const signedValue = new Intl.NumberFormat("zh-CN", { signDisplay: "exceptZero" });

export function WeeklyReviewPanel({ refreshTrigger = 0 }: { refreshTrigger?: number } = {}) {
  const [state, setState] = useState<ReviewState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetchWeeklyReview(controller.signal)
      .then((review) => {
        if (!controller.signal.aborted) setState({ status: "ready", review });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState((current) => (current.status === "ready" ? current : { status: "error" }));
      });
    return () => controller.abort();
  }, [attempt, refreshTrigger]);

  const review = state.status === "ready" ? state.review : null;

  return (
    <section aria-labelledby="weekly-review-heading" className="weekly-review" id="weekly-review">
      <header className="weekly-review__header">
        <h2 id="weekly-review-heading">周复盘</h2>
        {review ? (
          <p className="weekly-review__dates">
            <time dateTime={review.weekStart}>{formatTaskDate(review.weekStart)}</time>
            {" 至 "}
            <time dateTime={review.weekEnd}>{formatTaskDate(review.weekEnd)}</time>
          </p>
        ) : null}
      </header>
      {state.status === "loading" ? <p className="weekly-review__notice" role="status">正在读取周复盘…</p> : null}
      {state.status === "error" ? (
        <div className="weekly-review__notice">
          <p className="form-error" role="alert">暂时无法读取周复盘。</p>
          <button
            className="text-button"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((previous) => previous + 1);
            }}
            type="button"
          >
            重新读取周复盘
          </button>
        </div>
      ) : null}
      {review ? (
        <div className="weekly-review__columns">
          <section aria-labelledby="weekly-main-heading" className="weekly-review__lane">
            <header className="weekly-review__lane-heading">
              <h3 id="weekly-main-heading"><Flag aria-hidden="true" size={16} />本周主线</h3>
              <p>已完成 {review.completedMainTasks} / {review.mainTasks.length}</p>
            </header>
            {review.mainTasks.length ? (
              <ul className="weekly-review__list">
                {review.mainTasks.map((task) => {
                  const completedDate = task.completedDate;
                  const completedThisWeek = completedDate !== null
                    && completedDate >= review.weekStart && completedDate <= review.weekEnd;
                  const date = completedThisWeek ? completedDate : task.scheduledDate;
                  return (
                    <li className="weekly-review__row" key={task.id}>
                      <div>
                        <p className="weekly-review__label">{task.title}</p>
                        <p className="weekly-review__detail">
                          {completedThisWeek ? "完成于 " : "计划于 "}
                          <time dateTime={date}>{formatTaskDate(date)}</time>
                        </p>
                      </div>
                      <span className="weekly-review__status" data-done={completedThisWeek || undefined}>
                        {getStatusLabel(task.status)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="weekly-review__empty">本周还没有主线记录。</p>}
          </section>
          <section aria-labelledby="weekly-goals-heading" className="weekly-review__lane">
            <header className="weekly-review__lane-heading">
              <h3 id="weekly-goals-heading"><TrendUp aria-hidden="true" size={16} />目标进展</h3>
              <p>本周净变化</p>
            </header>
            {review.goalProgress.length ? (
              <ul className="weekly-review__list">
                {review.goalProgress.map((goal) => (
                  <li className="weekly-review__row" key={goal.goalId}>
                    <div>
                      <p className="weekly-review__label">{goal.title}</p>
                      <p className="weekly-review__detail">{goal.startValue} → {goal.endValue} {goal.metric}</p>
                    </div>
                    <span className="weekly-review__delta" data-gain={goal.delta > 0 || undefined}>
                      {signedValue.format(goal.delta)} {goal.metric}
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="weekly-review__empty">本周还没有记录到目标进度变化。</p>}
          </section>
        </div>
      ) : null}
    </section>
  );
}
