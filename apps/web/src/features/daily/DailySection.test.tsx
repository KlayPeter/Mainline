import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DayState, Task } from "@mainline/contracts";

import { DailySection } from "./DailySection";

const dailyTask = {
  id: "daily-1",
  title: "多邻国 20 分钟",
  details: "完成今天的英语练习。",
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
  instantReward: "刷 10 分钟手机",
  experienceReward: 5,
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
  createdAt: "2026-12-06T08:00:00.000Z",
  updatedAt: "2026-12-06T08:00:00.000Z",
  startedAt: null,
  activeStartedAt: null,
  focusSeconds: 0,
  interruptionCount: 0,
  completedAt: null,
} as const;

const openDay: DayState = {
  date: "2026-12-06",
  closed: false,
  closeDueAt: "2026-12-06T16:00:00.000Z",
  extensionCount: 0,
  mode: null,
  leaveReason: null,
  requiredTotal: 1,
  requiredCompleted: 0,
  dailyTotal: 1,
  dailyCompleted: 0,
  canUndo: false,
  mood: 62,
  leaveDaysUsed: 0,
  leaveDaysLimit: 4,
};

const closedDay: DayState = {
  ...openDay,
  closed: true,
  mode: "sleep",
  requiredCompleted: 0,
  canUndo: true,
  mood: 60,
};

describe("DailySection", () => {
  it("renders the daily checklist and completes an item", () => {
    const onComplete = vi.fn();
    const onOpenTemplates = vi.fn();

    render(
      <DailySection
        dayState={openDay}
        isActiveDay
        isBusy={false}
        onComplete={onComplete}
        onOpenSleep={vi.fn()}
        onOpenTemplates={onOpenTemplates}
        onUndo={vi.fn()}
        tasks={[dailyTask as unknown as Task]}
      />,
    );

    expect(screen.getByRole("heading", { name: "日常" })).toBeVisible();
    expect(screen.getByText("心情 62 · 不错")).toBeVisible();
    expect(screen.getByText("多邻国 20 分钟")).toBeVisible();
    expect(screen.getByText("完成后：刷 10 分钟手机")).toBeVisible();

    fireEvent.click(screen.getByRole("checkbox", { name: "完成日常：多邻国 20 分钟" }));
    expect(onComplete).toHaveBeenCalledWith(dailyTask);

    fireEvent.click(screen.getByRole("button", { name: /添加第一条日常|管理/ }));
    expect(onOpenTemplates).toHaveBeenCalled();
  });

  it("locks a closed day and offers undo", () => {
    const onUndo = vi.fn();

    render(
      <DailySection
        dayState={closedDay}
        isActiveDay
        isBusy={false}
        onComplete={vi.fn()}
        onOpenSleep={vi.fn()}
        onOpenTemplates={vi.fn()}
        onUndo={onUndo}
        tasks={[dailyTask as unknown as Task]}
      />,
    );

    expect(screen.getByText("今天已结算")).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "完成日常：多邻国 20 分钟" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "撤销" }));
    expect(onUndo).toHaveBeenCalled();
  });
});
