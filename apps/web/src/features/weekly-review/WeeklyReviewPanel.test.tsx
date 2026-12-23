import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { WeeklyReview } from "@mainline/contracts";

import { WeeklyReviewPanel } from "./WeeklyReviewPanel";

const report: WeeklyReview = {
  weekStart: "2026-12-21",
  weekEnd: "2026-12-27",
  completedMainTasks: 1,
  mainTasks: [
    {
      id: "backlog",
      title: "交付任务说明",
      scheduledDate: "2026-12-20",
      status: "completed",
      completedAt: "2026-12-21T10:00:00+08:00",
      completedDate: "2026-12-21",
    },
    {
      id: "pending",
      title: "继续跟进反馈",
      scheduledDate: "2026-12-23",
      status: "planned",
      completedAt: null,
      completedDate: null,
    },
  ],
  goalProgress: [
    { goalId: "reading", title: "本月阅读目标", metric: "章", startValue: 2, endValue: 5, delta: 3 },
    { goalId: "budget", title: "预算调整", metric: "元", startValue: 40, endValue: 35, delta: -5 },
  ],
};

function reportResponse(value: WeeklyReview) {
  return new Response(JSON.stringify(value));
}

describe("WeeklyReviewPanel", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the report's week, main tasks, and signed goal changes", async () => {
    const fetchReport = vi.fn(async () => reportResponse(report));
    vi.stubGlobal("fetch", fetchReport);

    render(<WeeklyReviewPanel />);

    const panel = screen.getByRole("region", { name: "周复盘" });
    expect(await within(panel).findByText("交付任务说明")).toBeVisible();
    expect(within(panel).getByRole("heading", { name: "本周主线" })).toBeVisible();
    expect(within(panel).getByText("已完成 1 / 2")).toBeVisible();
    expect(within(panel).getByText("继续跟进反馈")).toBeVisible();
    expect(within(panel).getByText("预算调整")).toBeVisible();
    expect(within(panel).getByText("2 → 5 章")).toBeVisible();
    expect(within(panel).getByText("+3 章")).toBeVisible();
    expect(within(panel).getByText("-5 元")).toBeVisible();
    expect(within(panel).getByText(/12月27日/)).toHaveAttribute("datetime", report.weekEnd);
    expect(fetchReport).toHaveBeenCalledWith("/api/stats/weekly-review", { signal: expect.any(AbortSignal) });
  });

  it("offers retry and can show a genuinely empty week", async () => {
    const fetchReport = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(reportResponse({ ...report, completedMainTasks: 0, mainTasks: [], goalProgress: [] }));
    vi.stubGlobal("fetch", fetchReport);

    render(<WeeklyReviewPanel />);

    expect(await screen.findByRole("alert")).toHaveTextContent("暂时无法读取周复盘。");
    fireEvent.click(screen.getByRole("button", { name: "重新读取周复盘" }));
    expect(await screen.findByText("本周还没有主线记录。")).toBeVisible();
    expect(screen.getByText("本周还没有记录到目标进度变化。")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
