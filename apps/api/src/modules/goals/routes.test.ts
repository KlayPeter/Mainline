import { afterEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";

describe("chapter and goal routes", () => {
  const apps: ReturnType<typeof createApp>[] = [];
  afterEach(async () => { await Promise.all(apps.splice(0).map((app) => app.close())); });

  it("keeps multiple domain chapters and marks a goal achieved only after user progress reaches its target", async () => {
    const app = createApp({ databasePath: ":memory:" });
    apps.push(app);
    const chapter = await app.inject({ method: "POST", url: "/chapters", payload: { domain: "career", title: "应届生毕业第一阶段 · 过渡", description: "适应工作和探索学习。", startedOn: "2026-08-14", endsOn: "2026-11-30" } });
    expect(chapter.statusCode).toBe(201);
    const chapterId = chapter.json().id as string;
    const goal = await app.inject({ method: "POST", url: "/goals", payload: { chapterId, title: "获得工作认可", definition: "能承担独立工作，获得几次夸奖认可并争取年底调薪。", metric: "获得认可次数", targetValue: 3, targetDate: "2026-11-30" } });
    expect(goal.statusCode).toBe(201);
    const goalId = goal.json().id as string;
    const progressing = await app.inject({ method: "POST", url: `/goals/${goalId}/progress`, payload: { currentValue: 2 } });
    expect(progressing.json()).toMatchObject({ status: "active", currentValue: 2 });
    const achieved = await app.inject({ method: "POST", url: `/goals/${goalId}/progress`, payload: { currentValue: 3 } });
    expect(achieved.json()).toMatchObject({ status: "achieved", currentValue: 3 });
    const map = await app.inject({ method: "GET", url: "/chapters" });
    expect(map.json()).toMatchObject({ chapters: [{ id: chapterId, domain: "career", goals: [{ id: goalId, status: "achieved" }] }] });
  });

  it("edits and archives a goal while preserving task links and prior progress", async () => {
    const app = createApp({ databasePath: ":memory:" });
    apps.push(app);
    const chapterRequest = { domain: "learning", title: "课程", description: "", startedOn: "2026-08-14" };
    const first = await app.inject({ method: "POST", url: "/chapters", payload: chapterRequest });
    const next = await app.inject({ method: "POST", url: "/chapters", payload: { ...chapterRequest, title: "后续研修" } });
    const goalInput = { chapterId: first.json().id as string, title: "完成课程", definition: "", metric: "节", targetValue: 2 };
    const created = await app.inject({ method: "POST", url: "/goals", payload: { ...goalInput, targetDate: "2026-11-30" } });
    expect(created.statusCode).toBe(201);
    const goalId = created.json().id as string;
    const path = `/goals/${goalId}`;
    const task = { goalId, lane: "side", form: "one_off", scheduledDate: "2026-08-15", timeBlock: "anytime", title: "课程第一节", details: "" };
    const linked = await app.inject({ method: "POST", url: "/tasks", payload: task });
    expect(linked.statusCode).toBe(201);

    const achieved = await app.inject({ method: "POST", url: `${path}/progress`, payload: { currentValue: 2 } });
    expect(achieved.json()).toMatchObject({ status: "achieved", currentValue: 2, metricLocked: true, linkedTaskCount: 1 });
    const edit = { ...goalInput, chapterId: next.json().id as string, title: "继续研修", targetValue: 5, targetDate: null };
    const unitChange = await app.inject({ method: "PATCH", url: path, payload: { ...edit, metric: "小时" } });
    expect(unitChange.statusCode).toBe(409);
    const edited = await app.inject({ method: "PATCH", url: path, payload: edit });
    expect(edited.statusCode).toBe(200);
    expect(edited.json()).toMatchObject({ id: goalId, ...edit, status: "active", currentValue: 2, linkedTaskCount: 1 });

    const archived = await app.inject({ method: "PATCH", url: `${path}/archive`, payload: { archived: true } });
    expect(archived.json()).toMatchObject({ archivedAt: expect.any(String), status: "active", linkedTaskCount: 1, currentValue: 2 });
    const progress = await app.inject({ method: "POST", url: `${path}/progress`, payload: { currentValue: 3 } });
    expect(progress.statusCode).toBe(409);
    const taskEdit = await app.inject({ method: "PATCH", url: `/tasks/${linked.json().id}`, payload: { goalId, title: "课程第一节预习" } });
    expect(taskEdit.json()).toMatchObject({ goalId, title: "课程第一节预习" });
    const newLink = await app.inject({ method: "POST", url: "/tasks", payload: task });
    expect(newLink.statusCode).toBe(409);

    const restored = await app.inject({ method: "PATCH", url: `${path}/archive`, payload: { archived: false } });
    expect(restored.json()).toMatchObject({ archivedAt: null, status: "active", linkedTaskCount: 1, currentValue: 2 });
    const resumed = await app.inject({ method: "POST", url: `${path}/progress`, payload: { currentValue: 3 } });
    expect(resumed.json()).toMatchObject({ currentValue: 3, metricLocked: true });
  });
});
