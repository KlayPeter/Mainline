import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DayState, Task } from "@mainline/contracts";
import { TodayScreen } from "./TodayScreen";

const plannedTask = {
  id: "task-1",
  title: "完成 Agent 课程第一节",
  details: "记录关键概念并做出一个小练习。",
  goalId: null,
  lane: "main",
  form: "one_off",
  kind: "main",
  templateId: null,
  scheduledDate: "2026-08-14",
  timeBlock: "morning",
  completionMode: "direct",
  dailyRequired: false,
  attribute: "none",
  attributeAmount: 0,
  instantReward: "",
  experienceReward: 10,
  experienceGranted: 0,
  rewardTitle: "",
  rewardStatus: "none",
  penaltyKind: "none",
  penaltyDetail: "",
  penaltyAmount: null,
  penaltyStatus: "none",
  penaltyDueAt: null,
  resultSummary: null,
  selfAssessment: null,
  resultSubmittedAt: null,
  incompleteReason: null,
  status: "planned",
  createdAt: "2026-08-14T08:00:00.000Z",
  updatedAt: "2026-08-14T08:00:00.000Z",
  startedAt: null,
  activeStartedAt: null,
  focusSeconds: 0,
  interruptionCount: 0,
  completedAt: null,
} as const;

const dayState = {
  date: "2026-08-14",
  closed: false,
  closeDueAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  extensionCount: 0,
  mode: null,
  leaveReason: null,
  requiredTotal: 0,
  requiredCompleted: 0,
  dailyTotal: 0,
  dailyCompleted: 0,
  canUndo: false,
  mood: 60,
  leaveDaysUsed: 0,
  leaveDaysLimit: 4,
} as const;

describe("TodayScreen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("changes the avatar through focus, pause, completion and sleep", async () => {
    const focusTask: Task = {
      ...plannedTask,
      status: "in_progress",
      startedAt: "2026-08-14T08:00:00.000Z",
      activeStartedAt: "2026-08-14T08:00:00.000Z",
    };
    const completedTask: Task = {
      ...plannedTask,
      status: "completed",
      experienceGranted: 10,
      completedAt: "2026-08-14T09:00:00.000Z",
    };
    let task: Task = plannedTask;
    let day: DayState = dayState;
    let nextTask: Task | undefined;
    const planEndpoint = `/api/reviews/${dayState.date}/next-step-task`;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.includes("/days/state")) {
        return new Response(JSON.stringify(day));
      }

      if (url === "/api/reviews") {
        return new Response(JSON.stringify({
          reviews: [{
            date: dayState.date,
            progress: "完成课程第一节。",
            obstacles: "",
            nextStep: "整理第一节的笔记",
            keepAsMemory: false,
            createdAt: plannedTask.createdAt,
            updatedAt: plannedTask.updatedAt,
          }],
        }));
      }

      if (url === planEndpoint && init?.method === "POST") {
        const { title } = JSON.parse(String(init.body)) as { title: string };
        nextTask = { ...plannedTask, id: "review-task", scheduledDate: day.date, title };
        return Response.json(nextTask, { status: 201 });
      }

      if (url.endsWith("/close")) {
        day = { ...day, closed: true, mode: "sleep" };
        return new Response(JSON.stringify(day));
      }

      if (url.startsWith("/api/tasks/carryover?")) {
        return new Response(JSON.stringify({ tasks: [], mainBecomesSide: false }));
      }

      if (url.includes("/tasks") && url.includes("date=")) {
        const tasks = task.status === "completed"
          ? [task, { ...plannedTask, id: "task-2", title: "第二条主线" }]
          : [task];
        return new Response(JSON.stringify({ tasks: url.includes(plannedTask.scheduledDate) ? tasks : nextTask ? [nextTask] : [] }));
      }

      if (url.endsWith("/start") || url.endsWith("/resume")) {
        task = focusTask;
      } else if (url.endsWith("/pause")) {
        task = { ...focusTask, status: "paused", activeStartedAt: null };
      } else if (url.endsWith("/complete")) {
        task = completedTask;
      } else {
        throw new Error(`unexpected fetch: ${url}`);
      }

      return new Response(JSON.stringify(task));
    });
    vi.stubGlobal("fetch", fetchMock);

    const onAvatarPoseChange = vi.fn();
    function Page() {
      const [isComposerOpen, setComposerOpen] = useState(false);
      return (
        <TodayScreen
          avatarOutfit="black"
          isComposerOpen={isComposerOpen}
          onAvatarPoseChange={onAvatarPoseChange}
          onComposerOpenChange={setComposerOpen}
        />
      );
    }
    const current = render(<Page />);
    const avatarImage = () => current.container.querySelector(".player-avatar img");

    expect(await screen.findByRole("heading", { name: plannedTask.title })).toBeVisible();
    expect(avatarImage()).toHaveAttribute("src", "/avatar/black-idle.webp");
    fireEvent.click(screen.getByText("更多操作"));
    expect(screen.getByRole("button", { name: "未完成结算" })).toBeVisible();
    fireEvent.click(screen.getByText("更多操作"));

    fireEvent.click(screen.getByRole("button", { name: "开始专注" }));
    await screen.findByText("专注中");
    expect(avatarImage()).toHaveAttribute("src", "/avatar/black-focus.webp");
    fireEvent.click(screen.getByRole("button", { name: "暂停" }));
    await screen.findByText("休息中");
    expect(avatarImage()).toHaveAttribute("src", "/avatar/black-rest.webp");
    fireEvent.click(screen.getByRole("button", { name: "继续专注" }));
    await screen.findByText("专注中");

    fireEvent.click(screen.getByRole("button", { name: "完成" }));

    expect(await screen.findByText(`已完成：${plannedTask.title}，获得 10 经验`)).toBeVisible();
    expect(avatarImage()).toHaveAttribute("src", "/avatar/black-complete.webp");
    expect(screen.getByText("已完成 · +10 经验", { selector: ".task-card__completed span" })).toBeVisible();
    expect(screen.getByRole("region", { name: "其他安排" })).toBeVisible();
    const mainLane = screen.getByRole("region", { name: "今日主线" });
    expect(within(mainLane).getByRole("heading", { name: "第二条主线" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /准备睡了/ }));
    fireEvent.click(screen.getByRole("button", { name: "确认睡觉" }));
    expect(await screen.findByText("今天已结算")).toBeVisible();
    expect(screen.getByRole("heading", { name: "留一段复盘" })).toBeVisible();
    expect(avatarImage()).toHaveAttribute("src", "/avatar/black-rest.webp");
    await waitFor(() => expect(onAvatarPoseChange).toHaveBeenLastCalledWith("rest"));

    fireEvent.click(screen.getByRole("button", { name: "查看前一天" }));
    await screen.findByText("这一天没有日常记录。");
    expect(avatarImage()).toBeNull();
    expect(onAvatarPoseChange).toHaveBeenLastCalledWith("rest");

    current.unmount();
    day = { ...dayState, date: "2026-08-15" };
    const nextDay = render(<Page />);
    await screen.findByText("待机");
    await screen.findByText("还没有主线");
    expect(nextDay.container.querySelector(".player-avatar img")).toHaveAttribute("src", "/avatar/black-idle.webp");
    await waitFor(() => expect(onAvatarPoseChange).toHaveBeenLastCalledWith("idle"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const planButton = await screen.findByRole("button", { name: "安排为今日任务" });
    planButton.focus();
    fireEvent.click(planButton);
    expect(await screen.findByRole("textbox", { name: "任务标题" })).toHaveValue("整理第一节的笔记");
    expect(fetchMock.mock.calls.some(([url]) => url === "/api/tasks")).toBe(false);
    expect(fetchMock.mock.calls.some(([url]) => url === planEndpoint)).toBe(false);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(planButton).toHaveFocus();

    fireEvent.click(planButton);
    fireEvent.change(await screen.findByRole("textbox", { name: "任务标题" }), { target: { value: "编辑过的行动" } });
    fireEvent.click(screen.getByRole("button", { name: "安排任务" }));
    expect(await screen.findByRole("heading", { name: "编辑过的行动" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "安排为今日任务" })).not.toBeInTheDocument();
  });

  it("previews yesterday's work and refreshes today's tasks after an explicit one-click carryover", async () => {
    const yesterday: Task = {
      ...plannedTask,
      id: "yesterday-main",
      title: "承接昨天的表格",
      scheduledDate: "2026-08-13",
      status: "paused",
      focusSeconds: 120,
      startedAt: "2026-08-13T08:00:00.000Z",
    };
    const side: Task = { ...yesterday, id: "yesterday-side", title: "核对数据", lane: "side", kind: "side" };
    const movedSide = { ...side, scheduledDate: dayState.date };
    const moved: Task = { ...yesterday, lane: "side", scheduledDate: dayState.date };
    let transferred = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/days/state") return Response.json(dayState);
      if (url === "/api/reviews") return Response.json({ reviews: [] });
      if (url === `/api/tasks/carryover?date=${dayState.date}`) {
        return Response.json({ tasks: transferred ? [] : [yesterday, side], mainBecomesSide: !transferred });
      }
      if (url === "/api/tasks/carryover") {
        expect(init?.method).toBe("POST");
        expect(JSON.parse(String(init?.body))).toEqual({ date: dayState.date });
        transferred = true;
        return Response.json({ tasks: [moved, movedSide], mainBecomesSide: true });
      }
      if (url === `/api/tasks?date=${dayState.date}`) {
        return Response.json({ tasks: transferred ? [plannedTask, moved, movedSide] : [plannedTask] });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<TodayScreen avatarOutfit="black" isComposerOpen={false} onAvatarPoseChange={vi.fn()} onComposerOpenChange={vi.fn()} />);
    const carryover = await screen.findByRole("region", { name: "昨天未完成" });
    expect(within(carryover).getByText(yesterday.title)).toBeVisible();
    expect(within(carryover).getByText("今天已有主线，昨天的主线会接为支线。")).toBeVisible();
    expect(transferred).toBe(false);

    fireEvent.click(within(carryover).getByRole("button", { name: "全部接到今天" }));
    expect(await screen.findByText("已把 2 项任务接到今天。 昨天的主线已改为支线。")).toBeVisible();
    expect(screen.queryByRole("region", { name: "昨天未完成" })).not.toBeInTheDocument();
    const todayMain = screen.getByRole("region", { name: "今日主线" });
    expect(within(todayMain).getByRole("heading", { name: plannedTask.title })).toBeVisible();
    const other = screen.getByRole("region", { name: "支线任务" });
    expect(within(other).getByRole("heading", { name: yesterday.title })).toBeVisible();
  });

  it("refreshes to the new logical day when a stale daily checkbox is rejected", async () => {
    const daily: Task = {
      ...plannedTask,
      id: "expired-daily",
      title: "昨日的日常",
      kind: "daily",
      lane: "routine",
      templateId: "routine-1",
    };
    let expired = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/days/state") {
        return Response.json(expired ? { ...dayState, date: "2026-08-15" } : dayState);
      }
      if (url.startsWith("/api/tasks/carryover?")) return Response.json({ tasks: [], mainBecomesSide: false });
      if (url === "/api/reviews") return Response.json({ reviews: [] });
      if (url === `/api/daily-tasks/${daily.id}/complete`) {
        expired = true;
        return Response.json({ code: "DAILY_TASK_CONFLICT", message: "这条日常已经结算，不能再勾选。" }, { status: 409 });
      }
      if (url.startsWith("/api/tasks?")) return Response.json({ tasks: url.includes(dayState.date) ? [daily] : [] });
      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <TodayScreen
        avatarOutfit="black"
        isComposerOpen={false}
        onAvatarPoseChange={vi.fn()}
        onComposerOpenChange={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("checkbox", { name: "完成日常：昨日的日常" }));
    expect(await screen.findByText("这条日常已经结算，不能再勾选。")).toBeVisible();
    expect(screen.getByLabelText("查看日期")).toHaveValue("2026-08-15");
    expect(screen.queryByRole("checkbox", { name: "完成日常：昨日的日常" })).not.toBeInTheDocument();
    expect(screen.queryByText(/已完成：昨日的日常/)).not.toBeInTheDocument();
  });

  it("lists overdue tasks across multiple days and lets the user reschedule a single task to tomorrow", async () => {
    const olderTask: Task = {
      ...plannedTask,
      id: "older-side",
      title: "三天前的旧任务",
      lane: "side",
      kind: "side",
      scheduledDate: "2026-08-11",
    };
    let movedToTomorrow = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/days/state") return Response.json(dayState);
      if (url === "/api/reviews") return Response.json({ reviews: [] });
      if (url === `/api/tasks/carryover?date=${dayState.date}`) {
        return Response.json({ tasks: movedToTomorrow ? [] : [olderTask], mainBecomesSide: false });
      }
      if (url === "/api/tasks/carryover") {
        expect(JSON.parse(String(init?.body))).toEqual({
          date: dayState.date,
          taskIds: [olderTask.id],
          targetDate: "2026-08-15",
        });
        movedToTomorrow = true;
        return Response.json({ tasks: [{ ...olderTask, scheduledDate: "2026-08-15" }], mainBecomesSide: false });
      }
      if (url === `/api/tasks?date=${dayState.date}`) {
        return Response.json({ tasks: [plannedTask] });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<TodayScreen avatarOutfit="black" isComposerOpen={false} onAvatarPoseChange={vi.fn()} onComposerOpenChange={vi.fn()} />);
    const carryover = await screen.findByRole("region", { name: "往日未完成" });
    expect(within(carryover).getByText("三天前的旧任务")).toBeVisible();
    expect(within(carryover).queryByRole("button", { name: "全部接到今天" })).not.toBeInTheDocument();
    expect(within(carryover).getByRole("button", { name: "接到今天：三天前的旧任务" })).toBeVisible();
    expect(within(carryover).getByText(/08-11/)).toBeVisible();

    fireEvent.click(within(carryover).getByRole("button", { name: "改到明天：三天前的旧任务" }));
    expect(await screen.findByText("已改期到 2026-08-15：三天前的旧任务。")).toBeVisible();
    expect(screen.queryByRole("region", { name: "往日未完成" })).not.toBeInTheDocument();
  });
});
