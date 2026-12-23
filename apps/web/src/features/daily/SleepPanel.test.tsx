import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DayState, Task } from "@mainline/contracts";

import { SleepPanel } from "./SleepPanel";

const task = {
  id: "daily-1",
  title: "多邻国 20 分钟",
  details: "",
  goalId: null,
  lane: "routine",
  form: "routine",
  kind: "daily",
  templateId: "template-1",
  scheduledDate: "2026-12-06",
  timeBlock: "evening",
  completionMode: "direct",
  dailyRequired: true,
  attribute: "knowledge",
  attributeAmount: 1,
  instantReward: "",
  experienceReward: 5,
  experienceGranted: 5,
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
  status: "completed",
  createdAt: "2026-12-06T08:00:00.000Z",
  updatedAt: "2026-12-06T08:00:00.000Z",
  startedAt: null,
  activeStartedAt: null,
  focusSeconds: 0,
  interruptionCount: 0,
  completedAt: "2026-12-06T12:00:00.000Z",
} as const;

const plannedTask = {
  ...task,
  id: "daily-2",
  title: "睡前看两个知识视频",
  experienceGranted: 0,
  status: "planned",
  completedAt: null,
} as const;

const openDay: DayState = {
  date: "2026-12-06",
  closed: false,
  closeDueAt: "2026-12-06T16:00:00.000Z",
  extensionCount: 0,
  mode: null,
  leaveReason: null,
  requiredTotal: 2,
  requiredCompleted: 1,
  dailyTotal: 2,
  dailyCompleted: 1,
  canUndo: false,
  mood: 62,
  leaveDaysUsed: 1,
  leaveDaysLimit: 4,
};

const closedDay: DayState = {
  ...openDay,
  closed: true,
  mode: "sleep",
  canUndo: true,
  mood: 60,
};

describe("SleepPanel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the missed cost and closes the day", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.includes("/close")) {
        return new Response(JSON.stringify(closedDay));
      }

      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const onChanged = vi.fn();
    const onMessage = vi.fn();
    const onClose = vi.fn();

    render(
      <SleepPanel
        activityTasks={[
          task,
          { ...task, id: "main-1", kind: "main", lane: "main" },
          { ...plannedTask, id: "side-1", kind: "side", lane: "side", status: "in_progress" },
          { ...plannedTask, id: "other-date", kind: "side", lane: "side", scheduledDate: "2026-12-05" },
        ]}
        onChanged={onChanged}
        onClose={onClose}
        onMessage={onMessage}
        state={openDay}
        tasks={[task as unknown as Task, plannedTask as unknown as Task]}
      />,
    );

    expect(screen.getByRole("heading", { name: "准备睡了？" })).toBeVisible();
    expect(screen.getByText("日常完成")).toBeVisible();
    expect(screen.getByText("主线和支线 · 已完成 1 项 · 未完成 1 项")).toBeVisible();
    expect(screen.getByText("结算时会暂停进行中的专注。")).toBeVisible();
    expect(screen.getByText("睡前看两个知识视频")).toBeVisible();
    expect(screen.getByText("现在睡，这 1 项必做会记漏做，心情 -2。")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "确认睡觉" }));

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/days/2026-12-06/close",
        expect.objectContaining({ method: "POST" }),
      );
      expect(onChanged).toHaveBeenCalled();
      expect(onMessage).toHaveBeenCalledWith(expect.stringContaining("今天已结算"));
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("extends the deadline and asks for a leave reason", async () => {
    const extendedDay = { ...openDay, extensionCount: 1, closeDueAt: "2026-12-06T16:30:00.000Z" };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.includes("/extend")) {
        return new Response(JSON.stringify(extendedDay));
      }

      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const onClose = vi.fn();

    render(
      <SleepPanel
        onChanged={vi.fn()}
        onClose={onClose}
        onMessage={vi.fn()}
        state={openDay}
        tasks={[task as unknown as Task, plannedTask as unknown as Task]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "再等 30 分钟" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "今晚请假" }));
    expect(screen.getByRole("heading", { name: "今晚先请假" })).toBeVisible();
    expect(screen.getByLabelText("原因")).toBeVisible();
  });
});
