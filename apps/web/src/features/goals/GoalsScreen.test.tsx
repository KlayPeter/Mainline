import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { GoalMapResponse } from "@mainline/contracts";

import { GoalsScreen } from "./GoalsScreen";

afterEach(() => vi.unstubAllGlobals());

it("shows the selected chapter only and keeps archived goals in their own filtered chapter", async () => {
  const date = "2026-12-23";
  const goalFields = {
    definition: "", metric: "节", currentValue: 0, targetValue: 4, linkedTaskCount: 0, metricLocked: false,
    targetDate: null, status: "active", archivedAt: null, createdAt: date, updatedAt: date,
  } as const;
  const chapterFields = {
    description: "", domain: "learning", startedOn: date, endsOn: null, status: "active", createdAt: date, updatedAt: date,
  } as const;
  const map: GoalMapResponse = {
    chapters: [
      { ...chapterFields, id: "first", title: "入门学习", goals: [{ ...goalFields, id: "goal-1", chapterId: "first", title: "第一课" }] },
      { ...chapterFields, id: "second", title: "进阶研修", goals: [
        { ...goalFields, id: "goal-2", chapterId: "second", title: "进阶实战" },
        { ...goalFields, id: "goal-3", chapterId: "second", title: "旧课程", archivedAt: date },
      ] },
    ],
  };
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(map)));

  render(<GoalsScreen />);
  expect(await screen.findByRole("heading", { name: "第一课" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "进阶实战" })).not.toBeInTheDocument();
  const rail = screen.getByRole("group", { name: "章节" });
  fireEvent.click(within(rail).getByRole("button", { name: /进阶研修/ }));
  expect(screen.getByRole("heading", { name: "进阶实战" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "旧课程" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "归档（1）" }));
  expect(screen.getByRole("heading", { name: "旧课程" })).toBeVisible();
  expect(within(rail).getAllByRole("button")).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "当前目标" }));
  fireEvent.change(screen.getByRole("combobox", { name: "章节" }), { target: { value: "first" } });
  expect(screen.getByRole("heading", { name: "第一课" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "进阶实战" })).not.toBeInTheDocument();
});

it("keeps a blank edit from resetting progress and shows the saved goal state", async () => {
  const date = "2026-12-23";
  const goal = {
    id: "goal-1", chapterId: "chapter-1", title: "完成课程", definition: "", metric: "节",
    currentValue: 2, targetValue: 5, linkedTaskCount: 0, metricLocked: true, targetDate: null,
    status: "active", archivedAt: null, createdAt: date, updatedAt: date,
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

it("prefills goal details and confirms archive and restore without deleting progress", async () => {
  const date = "2026-12-23";
  let goal: GoalMapResponse["chapters"][number]["goals"][number] = {
    id: "goal-1", chapterId: "chapter-1", title: "完成课程", definition: "学习与复习", metric: "节",
    currentValue: 2, targetValue: 5, linkedTaskCount: 3, metricLocked: true, targetDate: date,
    status: "active", archivedAt: null, createdAt: date, updatedAt: date,
  };
  const fetchMock = vi.fn(async (path: string, options?: RequestInit) => {
    if (path === "/api/chapters") return Response.json({
      chapters: [{
        id: "chapter-1", title: "学习计划", description: "", domain: "learning",
        startedOn: date, endsOn: null, status: "active",
        createdAt: date, updatedAt: date, goals: [goal],
      }],
    });
    if (path.endsWith("/archive")) {
      const { archived } = JSON.parse(String(options?.body)) as { archived: boolean };
      goal = { ...goal, archivedAt: archived ? date : null };
    } else {
      goal = { ...goal, ...JSON.parse(String(options?.body)) };
    }
    return Response.json(goal);
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<GoalsScreen />);
  fireEvent.click(await screen.findByRole("button", { name: "编辑完成课程" }));
  expect(screen.getByLabelText("目标")).toHaveValue("完成课程");
  expect(screen.getByLabelText("如何衡量")).toHaveAttribute("readonly");
  fireEvent.change(screen.getByLabelText("目标"), { target: { value: "继续研修" } });
  fireEvent.change(screen.getByLabelText("期限（可选）"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "保存目标" }));
  expect(await screen.findByRole("heading", { name: "继续研修" })).toBeVisible();
  expect(goal.targetDate).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "归档继续研修" }));
  expect(fetchMock).not.toHaveBeenCalledWith("/api/goals/goal-1/archive", expect.anything());
  fireEvent.click(screen.getByRole("button", { name: "确认归档" }));
  await screen.findByText("目标已归档。");
  fireEvent.click(await screen.findByRole("button", { name: "归档（1）" }));
  expect(await screen.findByText("2 / 5 节")).toBeVisible();
  expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "恢复继续研修" }));
  fireEvent.click(screen.getByRole("button", { name: "确认恢复" }));
  await screen.findByText("目标已恢复。");
  fireEvent.click(screen.getByRole("button", { name: "当前目标" }));
  expect(await screen.findByRole("spinbutton", { name: "更新继续研修进度" })).toHaveValue(2);
});
