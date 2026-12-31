import { useCallback, useEffect, useRef, useState } from "react";

import type { DayState, Task } from "@mainline/contracts";

import { playGameSfx } from "../../../components/game-sfx";
import { getAvatarPose, type AvatarPose } from "../../avatar/Avatar";
import { completeDailyTask, DailyApiError, fetchDayState, undoDayClose } from "../../daily/api";
import { emitMissionToast, emitStatsChanged } from "../../shell/hud-events";
import {
  claimTaskReward,
  completeTask,
  confirmTaskResult,
  deleteTask,
  fetchTasks,
  fulfillTaskPenalty,
  pauseTask,
  resumeTask,
  startTask,
  TaskApiError,
} from "../api";
import { getTodayDate } from "../task-presentation";

export type LoadingState = "loading" | "ready" | "error";

export function useTodayScreen(
  onAvatarPoseChange: (pose: AvatarPose) => void,
  activeVisit = 0,
) {
  const [selectedDate, setSelectedDate] = useState(getTodayDate);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dayState, setDayState] = useState<DayState | null>(null);
  const [isDayReady, setIsDayReady] = useState(false);
  const [loadingState, setLoadingState] = useState<LoadingState>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [actionTaskId, setActionTaskId] = useState<string | null>(null);
  const didInitDate = useRef(false);
  const lastVisit = useRef(activeVisit);

  const loadTasks = useCallback(async (
    date: string,
    signal?: AbortSignal,
    options?: { silent?: boolean },
  ) => {
    if (!options?.silent) {
      setLoadingState("loading");
    }

    try {
      const response = await fetchTasks(date, signal);
      setTasks(response.tasks);
      setLoadingState("ready");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      if (!options?.silent) {
        setLoadingState("error");
      }

      setMessage(error instanceof TaskApiError ? error.message : "今天的安排暂时无法读取。");
    }
  }, []);

  const loadDayState = useCallback(async () => {
    try {
      const next = await fetchDayState();
      setDayState(next);

      if (!didInitDate.current) {
        didInitDate.current = true;
        setSelectedDate(next.date);
      }

      return next;
    } catch (error) {
      if (error instanceof DailyApiError) {
        setMessage(error.message);
      }

      return null;
    } finally {
      setIsDayReady(true);
    }
  }, []);

  useEffect(() => {
    void loadDayState();
  }, [loadDayState]);

  useEffect(() => {
    if (!isDayReady) {
      return;
    }

    const controller = new AbortController();
    void loadTasks(selectedDate, controller.signal);
    return () => controller.abort();
  }, [isDayReady, loadTasks, selectedDate]);

  useEffect(() => {
    if (!isDayReady) {
      return;
    }

    const due = dayState ? Date.parse(dayState.refreshAt ?? dayState.closeDueAt) : Date.now() + 60_000;
    const delay = Math.max(1_000, due - Date.now() + 1_000);
    const wasActiveDate = selectedDate === dayState?.date;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const next = await fetchDayState();
          setDayState(next);

          if (wasActiveDate && next.date !== selectedDate) {
            setSelectedDate(next.date);
          } else if (next.date === selectedDate) {
            await loadTasks(next.date, undefined, { silent: true });
          }
        } catch {
          // The next user action will retry the day state.
        }
      })();
    }, Math.min(delay, 2_147_000_000));

    return () => window.clearTimeout(timer);
  }, [dayState, isDayReady, loadTasks, selectedDate]);

  useEffect(() => {
    if (activeVisit === lastVisit.current || !isDayReady) {
      return;
    }
    lastVisit.current = activeVisit;

    const controller = new AbortController();
    void (async () => {
      try {
        const next = await fetchDayState();
        if (controller.signal.aborted) return;
        setDayState(next);
        if (next.date !== selectedDate && didInitDate.current && dayState?.date === selectedDate) {
          setSelectedDate(next.date);
        } else {
          await loadTasks(selectedDate, controller.signal, { silent: true });
        }
      } catch {
        // Keep current rendered data visible on silent revalidation failure.
      }
    })();

    return () => controller.abort();
  }, [activeVisit, dayState?.date, isDayReady, loadTasks, selectedDate]);

  const dayTasks = tasks.filter((task) => task.scheduledDate === selectedDate);
  const dailyTasks = dayTasks.filter((task) => task.kind === "daily");
  const mainTasks = dayTasks.filter((task) => task.lane === "main" && task.kind !== "daily");
  const openMainTask = mainTasks.find(({ status }) => !["completed", "incomplete", "abandoned", "closed"].includes(status));
  const mainTask = openMainTask ?? mainTasks[mainTasks.length - 1];
  const otherTasks = dayTasks.filter((task) => task.kind !== "daily" && task.id !== mainTask?.id);
  const isActiveDay = dayState?.date === selectedDate;
  const isArchiveDate = Boolean(dayState && !isActiveDay);
  const avatarPose = getAvatarPose(dayTasks, isActiveDay && dayState.closed);

  useEffect(() => {
    if (isActiveDay && loadingState === "ready") {
      onAvatarPoseChange(avatarPose);
    }
  }, [avatarPose, isActiveDay, loadingState, onAvatarPoseChange]);

  async function refreshDay() {
    const scrollY = window.scrollY;

    try {
      const next = await fetchDayState();
      const sameDate = next.date === selectedDate;
      setDayState(next);

      if (!sameDate) {
        setSelectedDate(next.date);
      } else {
        await loadTasks(next.date, undefined, { silent: true });
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => window.scrollTo(0, scrollY));
        });
      }
    } catch (error) {
      setMessage(error instanceof DailyApiError ? error.message : "日常状态暂时无法更新。");
    }
  }

  async function refreshWithMessage(nextMessage?: string) {
    await loadTasks(selectedDate, undefined, { silent: true });

    if (nextMessage) {
      setMessage(nextMessage);
    }
  }

  async function handleCompleteDaily(task: Task) {
    setActionTaskId(task.id);
    setMessage(null);

    try {
      await completeDailyTask(task.id);
      await refreshDay();
      emitStatsChanged();
      playGameSfx("complete");
      emitMissionToast({
        badge: "DAILY CLEAR",
        title: task.title,
        subtitle: "+2 积分已入账",
        icon: "coins",
        tone: "emerald",
      });
      setMessage(`已完成：${task.title}，+2 积分。`);
    } catch (error) {
      if (error instanceof DailyApiError && error.status === 409) {
        await refreshDay();
      }
      setMessage(error instanceof DailyApiError ? error.message : "这条日常没有勾上，请稍后再试。");
    } finally {
      setActionTaskId(null);
    }
  }

  async function handleUndoDay() {
    if (!dayState) {
      return;
    }

    try {
      await undoDayClose(dayState.date);
      await refreshDay();
      emitStatsChanged();
      setMessage("已撤销今天的结算。");
    } catch (error) {
      if (error instanceof DailyApiError && error.status === 409) {
        await refreshDay();
      }
      setMessage(error instanceof DailyApiError ? error.message : "撤销没有完成，请稍后再试。");
    }
  }

  async function runTaskAction(
    task: Task,
    action: () => Promise<unknown>,
    successMessage: string,
    feedback?: {
      refreshStats?: boolean;
      sfx?: "complete" | "main-passed" | "click";
      toast?: { badge: string; title: string; subtitle?: string; icon: "trophy" | "flag-objective" | "present"; tone: "sunset" | "cyan" | "emerald" };
    },
  ) {
    setActionTaskId(task.id);
    setMessage(null);

    try {
      await action();
      await refreshWithMessage(successMessage);
      if (feedback?.refreshStats) emitStatsChanged();
      if (feedback?.sfx) playGameSfx(feedback.sfx);
      if (feedback?.toast) emitMissionToast(feedback.toast);
    } catch (error) {
      setMessage(error instanceof TaskApiError ? error.message : "这次操作没有完成，请稍后再试。");
    } finally {
      setActionTaskId(null);
    }
  }

  function handleDelete(task: Task) {
    if (!window.confirm(`删除“${task.title}”？这条未完成任务将不再保留。`)) {
      return;
    }

    void runTaskAction(task, () => deleteTask(task.id), `已删除：${task.title}`);
  }

  return {
    selectedDate,
    setSelectedDate,
    dayState,
    loadingState,
    message,
    setMessage,
    actionTaskId,
    dayTasks,
    dailyTasks,
    openMainTask,
    mainTask,
    otherTasks,
    isActiveDay,
    isArchiveDate,
    avatarPose,
    loadTasks,
    refreshDay,
    refreshWithMessage,
    handleCompleteDaily,
    handleUndoDay,
    handleDelete,
    handleClaimReward: (task: Task) =>
      void runTaskAction(task, () => claimTaskReward(task.id), `已领取奖励：${task.rewardTitle}`, {
        refreshStats: true,
        sfx: "complete",
        toast: { badge: "REWARD CLAIMED", title: task.rewardTitle || task.title, icon: "present", tone: "emerald" },
      }),
    handleCompleteMain: (task: Task) =>
      void runTaskAction(task, () => completeTask(task.id), `已完成：${task.title}，获得 ${task.experienceReward} 经验`, {
        refreshStats: true,
        sfx: "main-passed",
        toast: {
          badge: "MISSION PASSED",
          title: task.title,
          subtitle: `+${task.experienceReward} 经验已记入成长档案`,
          icon: "trophy",
          tone: "sunset",
        },
      }),
    handleCompleteOther: (task: Task) =>
      void runTaskAction(task, () => completeTask(task.id), `已完成：${task.title}`, {
        refreshStats: true,
        sfx: "complete",
        toast: { badge: "TASK CLEAR", title: task.title, icon: "flag-objective", tone: "cyan" },
      }),
    handleConfirmResult: (task: Task) =>
      void runTaskAction(task, () => confirmTaskResult(task.id), `已确认完成：${task.title}`, {
        refreshStats: true,
        sfx: "main-passed",
        toast: { badge: "MISSION PASSED", title: task.title, subtitle: "成果已确认入档", icon: "trophy", tone: "sunset" },
      }),
    handleFulfillPenalty: (task: Task) =>
      void runTaskAction(task, () => fulfillTaskPenalty(task.id), "已记录惩罚兑现。", { refreshStats: true }),
    handlePause: (task: Task) =>
      void runTaskAction(task, () => pauseTask(task.id), `已暂停：${task.title}`),
    handleResume: (task: Task) =>
      void runTaskAction(task, () => resumeTask(task.id), `继续专注：${task.title}`, { sfx: "click" }),
    handleStart: (task: Task) =>
      void runTaskAction(task, () => startTask(task.id), `已认领：${task.title}`, { sfx: "click" }),
  };
}
