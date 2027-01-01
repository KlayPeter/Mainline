import { useEffect, useState } from "react";

import type { Task } from "@mainline/contracts";

export function formatFocusDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  if (hours) {
    return `${hours} 小时 ${minutes} 分`;
  }

  if (minutes) {
    return `${minutes} 分 ${seconds} 秒`;
  }

  return `${seconds} 秒`;
}

export function FocusDuration({ task }: { task: Task }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (task.status !== "in_progress" || !task.activeStartedAt) {
      return;
    }

    let intervalId: number | null = null;

    function startTicker() {
      if (intervalId !== null || document.hidden) {
        return;
      }
      intervalId = window.setInterval(() => setNow(Date.now()), 1_000);
    }

    function stopTicker() {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopTicker();
      } else {
        setNow(Date.now());
        startTicker();
      }
    }

    startTicker();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      stopTicker();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [task.activeStartedAt, task.status]);

  const activeStartedAt = task.activeStartedAt ? new Date(task.activeStartedAt).getTime() : Number.NaN;
  const liveSeconds = Number.isNaN(activeStartedAt)
    ? task.focusSeconds
    : task.focusSeconds + Math.max(0, Math.floor((now - activeStartedAt) / 1_000));

  return <span className="task-card__minor focus-duration">已专注 {formatFocusDuration(liveSeconds)}</span>;
}
