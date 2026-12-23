import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DailyReview, DayState } from "@mainline/contracts";

import { NextStepFromReview } from "./NextStepFromReview";
import { ReviewPanel } from "./ReviewPanel";

const review: DailyReview = {
  date: "2026-08-14",
  progress: "完成了今天的工作任务。",
  obstacles: "下班后精力不足。",
  nextStep: "明天先安排 25 分钟学习。",
  keepAsMemory: true,
  createdAt: "2026-08-14T12:00:00.000Z",
  updatedAt: "2026-08-14T12:00:00.000Z",
};

const day: DayState = {
  date: review.date,
  closed: true,
  closeDueAt: "2026-08-14T16:00:00.000Z",
  extensionCount: 0,
  mode: "sleep",
  leaveReason: null,
  requiredTotal: 0,
  requiredCompleted: 0,
  dailyTotal: 0,
  dailyCompleted: 0,
  canUndo: false,
  mood: 60,
  leaveDaysUsed: 0,
  leaveDaysLimit: 4,
};

const json = (body: unknown) => new Response(JSON.stringify(body));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ReviewPanel", () => {
  it("confirms saving an empty day's first review even without marking it as a memory", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ reviews: [] }))
      .mockResolvedValueOnce(json({ reviews: [] }))
      .mockResolvedValueOnce(json({ ...review, keepAsMemory: false }));
    vi.stubGlobal("fetch", fetchMock);

    render(<ReviewPanel date={review.date} />);
    fireEvent.click(screen.getByRole("button", { name: "今天写一下" }));
    expect(await screen.findByLabelText("有什么进展")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("有什么进展"), { target: { value: review.progress } });
    fireEvent.change(screen.getByLabelText("什么阻碍了你"), { target: { value: review.obstacles } });
    fireEvent.change(screen.getByLabelText("明天最小的一步"), { target: { value: review.nextStep } });
    fireEvent.click(screen.getByRole("button", { name: "保存复盘" }));

    expect(await screen.findByText("复盘已保存。")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("复盘已保存。");
    expect(screen.queryByText(review.nextStep)).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(2, `/api/reviews?date=${review.date}`, expect.anything());
    expect(fetchMock).toHaveBeenNthCalledWith(3, `/api/reviews/${review.date}`, expect.objectContaining({ method: "PUT" }));
  });

  it("refills the saved review and changes only the edited field on the API's logical date", async () => {
    const revisedStep = "先完成课程的第一个练习。";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ reviews: [review] }))
      .mockResolvedValueOnce(json(day))
      .mockResolvedValueOnce(json({ reviews: [review] }))
      .mockResolvedValueOnce(json({ ...review, nextStep: revisedStep }));
    vi.stubGlobal("fetch", fetchMock);

    render(<ReviewPanel />);
    expect(await screen.findByText(review.nextStep)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "今天写一下" }));
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(screen.getByLabelText("有什么进展")).toHaveValue(review.progress);
    expect(screen.getByLabelText("什么阻碍了你")).toHaveValue(review.obstacles);
    expect(screen.getByRole("checkbox")).toBeChecked();

    fireEvent.change(screen.getByLabelText("明天最小的一步"), { target: { value: revisedStep } });
    fireEvent.click(screen.getByRole("button", { name: "保存复盘" }));

    expect(await screen.findByText(revisedStep)).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(3, `/api/reviews?date=${review.date}`, expect.anything());
    expect(fetchMock).toHaveBeenNthCalledWith(4, `/api/reviews/${review.date}`, expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({
        progress: review.progress,
        obstacles: review.obstacles,
        nextStep: revisedStep,
        keepAsMemory: true,
      }),
    }));
  });

  it("keeps the form closed if the current review cannot be loaded", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ reviews: [review] }))
      .mockResolvedValueOnce(json(day))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<ReviewPanel />);
    fireEvent.click(screen.getByRole("button", { name: "今天写一下" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("请重试");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("NextStepFromReview", () => {
  it("only offers a previous review's non-empty next step and waits for confirmation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({
      reviews: [
        { ...review, date: "2026-08-16", nextStep: "今天刚写的下一步" },
        { ...review, date: "2026-08-15", nextStep: "" },
        { ...review, keepAsMemory: false },
      ],
    })));
    const onPlan = vi.fn();

    render(<NextStepFromReview date="2026-08-16" onPlan={onPlan} />);
    expect(await screen.findByText(review.nextStep)).toBeVisible();
    expect(onPlan).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "安排为今日任务" }));
    expect(onPlan).toHaveBeenCalledWith(review.nextStep, review.date);
  });

  it("hides the latest planned step without substituting an older review", async () => {
    const earlierReview = { ...review, date: "2026-08-13", nextStep: "较早的下一步" };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ reviews: [review, earlierReview] }))
      .mockResolvedValueOnce(json({ reviews: [{ ...review, nextStepPlannedAt: review.updatedAt }, earlierReview] }));
    vi.stubGlobal("fetch", fetchMock);
    const onPlan = vi.fn();
    const { rerender, unmount } = render(<NextStepFromReview date="2026-08-15" onPlan={onPlan} />);
    expect(await screen.findByRole("button", { name: "安排为今日任务" })).toBeVisible();

    rerender(<NextStepFromReview date="2026-08-15" plannedReviewDate={review.date} onPlan={onPlan} />);
    expect(screen.queryByRole("button", { name: "安排为今日任务" })).not.toBeInTheDocument();
    unmount();

    await act(async () => {
      render(<NextStepFromReview date="2026-08-15" onPlan={onPlan} />);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "安排为今日任务" })).not.toBeInTheDocument();
  });
});
