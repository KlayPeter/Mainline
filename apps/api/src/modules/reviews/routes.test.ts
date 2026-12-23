import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";

describe("daily review routes", () => {
  const apps: ReturnType<typeof createApp>[] = [];
  afterEach(async () => { await Promise.all(apps.splice(0).map((app) => app.close())); });
  it("keeps one editable local review per day and exposes it for later memory recall", async () => {
    const app = createApp({ databasePath: ":memory:" }); apps.push(app);
    const saved = await app.inject({ method: "PUT", url: "/reviews/2026-08-14", payload: { progress: "完成了需求梳理。", obstacles: "下班较晚。", nextStep: "明天先做课程第一节。", keepAsMemory: true } });
    expect(saved.statusCode).toBe(200); expect(saved.json()).toMatchObject({ date: "2026-08-14", keepAsMemory: true });
    const updated = await app.inject({ method: "PUT", url: "/reviews/2026-08-14", payload: { progress: "完成需求梳理并提交。", obstacles: "", nextStep: "明天开始 Agent 课程。", keepAsMemory: false } });
    expect(updated.json()).toMatchObject({ progress: "完成需求梳理并提交。", keepAsMemory: false });
    expect((await app.inject({ method: "GET", url: "/reviews" })).json()).toMatchObject({ reviews: [{ date: "2026-08-14", nextStep: "明天开始 Agent 课程。" }] });
    expect((await app.inject({ method: "GET", url: "/reviews?date=2026-08-14" })).json()).toEqual({ reviews: [updated.json()] });
    expect((await app.inject({ method: "GET", url: "/reviews?date=2026-08-15" })).json()).toEqual({ reviews: [] });
    expect((await app.inject({ method: "GET", url: "/reviews?date=invalid" })).statusCode).toBe(400);
  });

  it("plans a review's next step once, even when requests arrive together with different edits", async () => {
    const app = createApp({ databasePath: ":memory:" });
    apps.push(app);
    const reviewUrl = "/reviews/2026-08-14";
    const taskUrl = `${reviewUrl}/next-step-task`;
    const review = { progress: "", obstacles: "", nextStep: "开始第一节课", keepAsMemory: false };
    const task = {
      title: "做第一节课的练习",
      details: "完成第一个例题",
      lane: "side",
      form: "one_off",
      scheduledDate: "2026-08-15",
      timeBlock: "anytime",
    };

    expect((await app.inject({ method: "POST", url: taskUrl, payload: task })).json().code).toBe("REVIEW_NEXT_STEP_UNAVAILABLE");
    await app.inject({ method: "PUT", url: reviewUrl, payload: review });

    const rejected = await app.inject({ method: "POST", url: taskUrl, payload: { ...task, goalId: "missing-goal" } });
    expect(rejected.json().code).toBe("TASK_NOT_FOUND");
    expect((await app.inject({ method: "GET", url: "/reviews" })).json().reviews[0].nextStepPlannedAt).toBeNull();

    const responses = await Promise.all([
      app.inject({ method: "POST", url: taskUrl, payload: task }),
      app.inject({ method: "POST", url: taskUrl, payload: { ...task, title: "复习第一节课" } }),
    ]);
    expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 409]);
    const createdIndex = responses.findIndex((response) => response.statusCode === 201);
    const createdTask = responses[createdIndex]!.json();
    expect(createdTask).toMatchObject({
      title: createdIndex === 0 ? task.title : "复习第一节课",
      details: task.details,
      scheduledDate: task.scheduledDate,
    });
    expect(responses.find((response) => response.statusCode === 409)?.json().code).toBe("REVIEW_NEXT_STEP_ALREADY_PLANNED");
    expect((await app.inject({ method: "GET", url: "/tasks?date=2026-08-15" })).json().tasks).toEqual([createdTask]);

    const edited = await app.inject({ method: "PUT", url: reviewUrl, payload: { ...review, nextStep: "第二节课" } });
    expect(edited.json()).toMatchObject({ nextStep: "第二节课", nextStepPlannedAt: createdTask.createdAt });
    expect((await app.inject({ method: "POST", url: taskUrl, payload: task })).statusCode).toBe(409);
  });
});
