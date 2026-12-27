import { afterEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";

const templatePayload = {
  title: "多邻国 20 分钟",
  details: "完成今天的英语练习。",
  windowStart: "21:00",
  windowEnd: "23:30",
  targetMinutes: 20,
  required: true,
  attribute: "knowledge",
  attributeAmount: 1,
  instantReward: "刷 10 分钟手机",
} as const;

describe("daily routes", () => {
  const apps: ReturnType<typeof createApp>[] = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  function createTestApp(clock: { now: string }) {
    const app = createApp({
      databasePath: ":memory:",
      now: () => new Date(clock.now),
    });
    apps.push(app);
    return app;
  }

  async function createTemplate(
    app: ReturnType<typeof createApp>,
    overrides: Record<string, unknown> = {},
  ) {
    const response = await app.inject({
      method: "POST",
      url: "/daily-templates",
      payload: { ...templatePayload, ...overrides },
    });

    expect(response.statusCode).toBe(201);
    return response.json();
  }

  async function listTasks(app: ReturnType<typeof createApp>, date: string) {
    const response = await app.inject({ method: "GET", url: `/tasks?date=${date}` });
    expect(response.statusCode).toBe(200);
    return response.json().tasks as Array<Record<string, unknown>>;
  }

  async function stats(app: ReturnType<typeof createApp>) {
    const response = await app.inject({ method: "GET", url: "/stats" });
    expect(response.statusCode).toBe(200);
    return response.json();
  }

  it("generates one daily instance per template and credits points, mood, attribute, and experience", async () => {
    const clock = { now: "2026-12-06T08:00:00+08:00" };
    const app = createTestApp(clock);
    const template = await createTemplate(app);

    expect(template).toMatchObject({
      title: templatePayload.title,
      startsOn: "2026-12-06",
      attribute: "knowledge",
      active: true,
    });

    const firstState = await app.inject({ method: "GET", url: "/days/state" });
    expect(firstState.statusCode).toBe(200);
    expect(firstState.json()).toMatchObject({
      date: "2026-12-06",
      closed: false,
      requiredTotal: 1,
      requiredCompleted: 0,
      leaveDaysUsed: 0,
      leaveDaysLimit: 4,
      mode: null,
    });

    const tasks = await listTasks(app, "2026-12-06");
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      kind: "daily",
      templateId: template.id,
      attribute: "knowledge",
      attributeAmount: 1,
      dailyRequired: true,
      experienceReward: 5,
      status: "planned",
    });

    const completed = await app.inject({
      method: "POST",
      url: `/daily-tasks/${tasks[0].id}/complete`,
    });
    expect(completed.statusCode).toBe(200);
    expect(completed.json()).toMatchObject({ status: "completed", experienceGranted: 5 });

    expect(await stats(app)).toEqual({
      mood: 62,
      health: 0,
      technique: { total: 0, knowledge: 0, sport: 0, other: 0 },
      knowledge: 1,
      experience: 5,
      points: 2,
      level: 1,
      currentLevelExp: 5,
      nextLevelExp: 50,
    });

    const secondState = await app.inject({ method: "GET", url: "/days/state" });
    expect(secondState.json()).toMatchObject({
      dailyCompleted: 1,
      requiredCompleted: 1,
    });
  });

  it("closes a day with a missed daily, allows undo within five minutes, then rejects it", async () => {
    const clock = { now: "2026-12-06T22:00:00+08:00" };
    const app = createTestApp(clock);
    await createTemplate(app, { title: "多邻国 20 分钟" });
    await createTemplate(app, {
      title: "睡前看两个知识视频",
      attribute: "knowledge",
      instantReward: "",
    });

    const tasks = await listTasks(app, "2026-12-06");
    const completed = await app.inject({
      method: "POST",
      url: `/daily-tasks/${tasks[0].id}/complete`,
    });
    expect(completed.statusCode).toBe(200);

    const closed = await app.inject({
      method: "POST",
      url: "/days/2026-12-06/close",
      payload: { mode: "sleep" },
    });
    expect(closed.statusCode).toBe(200);
    expect(closed.json()).toMatchObject({
      closed: true,
      mode: "sleep",
      requiredTotal: 2,
      requiredCompleted: 1,
      canUndo: true,
    });

    const afterClose = await listTasks(app, "2026-12-06");
    const missed = afterClose.find((task) => task.id !== tasks[0].id);
    expect(missed).toMatchObject({ status: "incomplete", incompleteReason: "睡前未完成" });
    expect(await stats(app)).toMatchObject({ mood: 60, points: 2 });

    clock.now = "2026-12-06T22:01:00+08:00";
    const undone = await app.inject({ method: "POST", url: "/days/2026-12-06/undo" });
    expect(undone.statusCode).toBe(200);
    expect(undone.json()).toMatchObject({ closed: false, mode: null });

    const afterUndo = await listTasks(app, "2026-12-06");
    expect(afterUndo.find((task) => task.id === missed!.id)).toMatchObject({
      status: "planned",
      incompleteReason: null,
    });
    expect(await stats(app)).toMatchObject({ mood: 62, points: 2 });

    const closedAgain = await app.inject({
      method: "POST",
      url: "/days/2026-12-06/close",
      payload: { mode: "sleep" },
    });
    expect(closedAgain.statusCode).toBe(200);

    clock.now = "2026-12-06T22:07:00+08:00";
    const expired = await app.inject({ method: "POST", url: "/days/2026-12-06/undo" });
    expect(expired.statusCode).toBe(409);
    expect(expired.json().code).toBe("DAILY_UNDO_EXPIRED");
  });

  it("extends the close deadline up to 02:00 and keeps the logical day open past midnight", async () => {
    const clock = { now: "2026-12-06T23:50:00+08:00" };
    const app = createTestApp(clock);
    await createTemplate(app);

    const initialState = await app.inject({ method: "GET", url: "/days/state" });
    const initialDue = initialState.json().closeDueAt as string;

    for (let index = 0; index < 4; index += 1) {
      const extended = await app.inject({ method: "POST", url: "/days/2026-12-06/extend" });
      expect(extended.statusCode).toBe(200);
    }

    const extendedState = await app.inject({ method: "GET", url: "/days/state" });
    expect(extendedState.json()).toMatchObject({
      date: "2026-12-06",
      extensionCount: 4,
    });
    expect(new Date(extendedState.json().closeDueAt).toISOString()).toBe(
      "2026-12-06T18:00:00.000Z",
    );
    expect(extendedState.json().closeDueAt).not.toBe(initialDue);

    const tooLate = await app.inject({ method: "POST", url: "/days/2026-12-06/extend" });
    expect(tooLate.statusCode).toBe(409);
    expect(tooLate.json().code).toBe("DAILY_DAY_MAX_EXTENSION");

    clock.now = "2026-12-07T00:10:00+08:00";
    const stillYesterday = await app.inject({ method: "GET", url: "/days/state" });
    expect(stillYesterday.json()).toMatchObject({ date: "2026-12-06", closed: false });

    clock.now = "2026-12-07T02:01:00+08:00";
    const nextDay = await app.inject({ method: "GET", url: "/days/state" });
    expect(nextDay.json()).toMatchObject({ date: "2026-12-07", closed: false });

    const yesterdayTasks = await listTasks(app, "2026-12-06");
    expect(yesterdayTasks[0]).toMatchObject({ status: "incomplete", incompleteReason: "睡前未完成" });
  });

  it.each([
    {
      label: "close just before midnight",
      extend: false,
      closeAt: "2026-12-06T23:58:00+08:00",
      undoAt: "2026-12-07T00:02:00+08:00",
      reopenedUntil: "2026-12-06T16:07:00.000Z",
    },
    {
      label: "close after midnight with an extension",
      extend: true,
      closeAt: "2026-12-07T00:28:00+08:00",
      undoAt: "2026-12-07T00:31:00+08:00",
      reopenedUntil: "2026-12-06T16:36:00.000Z",
    },
  ])("preserves the undo window across midnight for $label", async ({ extend, closeAt, undoAt, reopenedUntil }) => {
    const date = "2026-12-06";
    const nextDate = "2026-12-07";
    const clock = { now: "2026-12-06T23:50:00+08:00" };
    const app = createTestApp(clock);
    await createTemplate(app);
    const [task] = await listTasks(app, date);

    if (extend) {
      const extended = await app.inject({ method: "POST", url: `/days/${date}/extend` });
      expect(extended.statusCode).toBe(200);
    }

    clock.now = closeAt;
    const close = () => app.inject({ method: "POST", url: `/days/${date}/close`, payload: { mode: "sleep" } });
    const closed = await close();
    expect(closed.statusCode).toBe(200);
    expect(closed.json()).toMatchObject({
      date,
      closed: true,
      canUndo: true,
      refreshAt: new Date(Date.parse(closeAt) + 300_000).toISOString(),
    });

    clock.now = undoAt;
    const stillClosed = await app.inject({ method: "GET", url: "/days/state" });
    expect(stillClosed.json()).toMatchObject({ date, closed: true, canUndo: true });
    expect(await listTasks(app, nextDate)).toEqual([]);
    expect(await stats(app)).toMatchObject({ points: 0, mood: 58 });

    const undone = await app.inject({ method: "POST", url: `/days/${date}/undo` });
    expect(undone.statusCode).toBe(200);
    expect(undone.json()).toMatchObject({ date, closed: false, closeDueAt: reopenedUntil, refreshAt: reopenedUntil });
    expect((await listTasks(app, date))[0]).toMatchObject({ id: task.id, status: "planned" });
    expect(await stats(app)).toMatchObject({ points: 0, mood: 60 });

    const complete = () => app.inject({ method: "POST", url: `/daily-tasks/${task.id}/complete` });
    expect((await complete()).statusCode).toBe(200);
    const reclosed = await close();
    expect(reclosed.statusCode).toBe(200);
    expect(await stats(app)).toMatchObject({ points: 4, experience: 5 });

    clock.now = new Date(Date.parse(reclosed.json().refreshAt) + 1).toISOString();
    const advanced = await app.inject({ method: "GET", url: "/days/state" });
    expect(advanced.json()).toMatchObject({ date: nextDate, closed: false });
    expect((await complete()).statusCode).toBe(200);
    expect(await stats(app)).toMatchObject({ points: 4, experience: 5 });
  });

  it.each([false, true])("rejects a stale check after the deadline with a prior refresh of %s", async (refreshFirst) => {
    const date = "2026-12-06";
    const clock = { now: "2026-12-06T23:59:50+08:00" };
    const app = createTestApp(clock);
    await createTemplate(app);
    const [task] = await listTasks(app, date);

    clock.now = "2026-12-07T00:00:10+08:00";
    if (refreshFirst) {
      expect((await app.inject({ method: "GET", url: "/days/state" })).json().date).toBe("2026-12-07");
    }

    const rejected = await app.inject({ method: "POST", url: `/daily-tasks/${task.id}/complete` });
    expect(rejected.statusCode).toBe(409);
    expect((await listTasks(app, date))[0]).toMatchObject({ id: task.id, status: "incomplete" });
    expect((await app.inject({ method: "GET", url: "/days/state" })).json().date).toBe("2026-12-07");
    expect(await stats(app)).toMatchObject({ points: 0, experience: 0, mood: 58 });
  });

  it("records leave without a mood penalty and requires a reason for sick leave", async () => {
    const clock = { now: "2026-12-06T12:00:00+08:00" };
    const app = createTestApp(clock);
    await createTemplate(app);

    const leave = await app.inject({
      method: "POST",
      url: "/days/2026-12-06/close",
      payload: { mode: "leave", reason: "出差，住酒店不方便。" },
    });
    expect(leave.statusCode).toBe(200);
    expect(leave.json()).toMatchObject({
      closed: true,
      mode: "leave",
      leaveReason: "出差，住酒店不方便。",
      leaveDaysUsed: 1,
    });

    const tasks = await listTasks(app, "2026-12-06");
    expect(tasks[0]).toMatchObject({ status: "incomplete", incompleteReason: "请假" });
    expect(await stats(app)).toMatchObject({ mood: 60, points: 0 });

    clock.now = "2026-12-07T08:00:00+08:00";
    const nextDay = await app.inject({ method: "GET", url: "/days/state" });
    expect(nextDay.json().date).toBe("2026-12-07");

    const missingReason = await app.inject({
      method: "POST",
      url: "/days/2026-12-07/close",
      payload: { mode: "sick_leave" },
    });
    expect(missingReason.statusCode).toBe(422);
    expect(missingReason.json().code).toBe("DAILY_LEAVE_REASON_REQUIRED");
  });

  it("caps the mood penalty when several days were missed while the app was closed", async () => {
    const clock = { now: "2026-12-06T22:00:00+08:00" };
    const app = createTestApp(clock);
    await createTemplate(app, { title: "日常一" });
    await createTemplate(app, { title: "日常二" });
    await createTemplate(app, { title: "日常三" });

    await app.inject({ method: "GET", url: "/days/state" });

    clock.now = "2026-12-10T08:00:00+08:00";
    const state = await app.inject({ method: "GET", url: "/days/state" });
    expect(state.json()).toMatchObject({ date: "2026-12-10", closed: false });

    expect(await stats(app)).toMatchObject({ mood: 50, points: 0, experience: 0 });

    const missedDay = await listTasks(app, "2026-12-06");
    expect(missedDay).toHaveLength(3);
    expect(missedDay.every((task) => task.status === "incomplete")).toBe(true);
  });

  it("updates today's unfinished instance when a template changes and deactivates on delete", async () => {
    const clock = { now: "2026-12-06T08:00:00+08:00" };
    const app = createTestApp(clock);
    const template = await createTemplate(app);

    const updated = await app.inject({
      method: "PATCH",
      url: `/daily-templates/${template.id}`,
      payload: { title: "多邻国 30 分钟", attribute: "health", attributeAmount: 2 },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({ title: "多邻国 30 分钟", attribute: "health" });

    const tasks = await listTasks(app, "2026-12-06");
    expect(tasks[0]).toMatchObject({
      title: "多邻国 30 分钟",
      attribute: "health",
      attributeAmount: 2,
    });

    const removed = await app.inject({
      method: "DELETE",
      url: `/daily-templates/${template.id}`,
    });
    expect(removed.statusCode).toBe(204);

    const listed = await app.inject({ method: "GET", url: "/daily-templates" });
    expect(listed.json().templates[0]).toMatchObject({ active: false });
  });
});
