import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { GoalMapResponse } from "@mainline/contracts";

import { GoalsScreen } from "./GoalsScreen";

afterEach(() => vi.unstubAllGlobals());

it("keeps a blank edit from resetting progress and shows the saved goal state", async () => {
  const date = "2026-12-23";
  const goal = {
    id: "goal-1", chapterId: "chapter-1", title: "完成课程", definition: "", metric: "节",
    currentValue: 2, targetValue: 5, linkedTaskCount: 0, targetDate: null,
    status: "active", createdAt: date, updatedAt: date,
  } as const;
  const map: GoalMapResponse = {
    chapters: [{
      id: "chapter-1", title: "学习计划", description: "", domain: "learning",
      startedOn: date, endsOn: null, status: "active",
      createdAt: date, updatedAt: date, goals: [goal],
    }],
  };
  const fetchMock = vi.fn(async (path: string) => {
    if (path === "/api/chapters") return Response.json(map);
    return Response.json({ ...goal, currentValue: 6, status: "achieved" });
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<GoalsScreen />);
  const editor = await screen.findByRole("spinbutton", { name: "更新完成课程进度" });
  fireEvent.change(editor, { target: { value: "" } });
  fireEvent.blur(editor);
  expect(editor).toHaveValue(2);
  expect(fetchMock).toHaveBeenCalledTimes(1);

  fireEvent.change(editor, { target: { value: "6" } });
  fireEvent.blur(editor);
  expect(await screen.findByText("已达成")).toBeVisible();
  expect(screen.getByText("6 / 5 节")).toBeVisible();
  expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/goals/goal-1/progress", expect.objectContaining({
    body: JSON.stringify({ currentValue: 6 }),
  }));
});
