import type { DayState, Task, TaskListResponse } from "@mainline/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../../app.js";

describe("closing a day with running tasks", () => {
  const date = "2026-12-23";
  const nextDate = "2026-12-24";
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 23, 22));
    app = createApp({ databasePath: ":memory:", now: () => new Date() });
  });

  afterEach(async () => {
    vi.useRealTimers();
    await app.close();
  });

  async function dayState() {
    const response = await app.inject({ method: "GET", url: "/days/state" });
    expect(response.statusCode).toBe(200);
    return response.json<DayState>();
  }

  async function createTask(title: string, lane: Task["lane"], scheduledDate = date) {
    const response = await app.inject({
      method: "POST",
      url: "/tasks",
      payload: { title, details: "", lane, form: "one_off", timeBlock: "anytime", scheduledDate },
    });
    expect(response.statusCode).toBe(201);
    return response.json<Task>().id;
  }

  async function taskAction(id: string, action: "start" | "pause" | "resume") {
    const response = await app.inject({ method: "POST", url: `/tasks/${id}/${action}` });
    expect(response.statusCode).toBe(200);
    return response.json<Task>();
  }

  async function tasks(scheduledDate: string) {
    const response = await app.inject({ method: "GET", url: `/tasks?date=${scheduledDate}` });
    expect(response.statusCode).toBe(200);
    return response.json<TaskListResponse>().tasks;
  }

  async function executionEvents() {
    const response = await app.inject({ method: "GET", url: "/system/backup" });
    expect(response.statusCode).toBe(200);
    return response.json().data.taskExecutionEvents;
  }

  it("pauses both lanes at sleep close and counts only new focus after carryover", async () => {
    await dayState();
    const main = await createTask("主线", "main");
    const side = await createTask("支线", "side");
    const future = await createTask("次日支线", "side", nextDate);
    const planned = await createTask("计划中的支线", "side");
    await taskAction(main, "start");
    vi.setSystemTime(new Date(2026, 11, 23, 22, 1));
    expect(await taskAction(main, "pause")).toMatchObject({ focusSeconds: 60 });
    vi.setSystemTime(new Date(2026, 11, 23, 22, 2));
    await taskAction(main, "resume");
    await taskAction(side, "start");
    await taskAction(future, "start");

    const settledAt = new Date(2026, 11, 23, 22, 5);
    vi.setSystemTime(settledAt);
    const close = { method: "POST", url: `/days/${date}/close`, payload: { mode: "sleep" } } as const;
    const closed = await app.inject(close);
    expect(closed.statusCode).toBe(200);
    expect(closed.json<DayState>().closed).toBe(true);
    const frozen = [
      expect.objectContaining({ id: main, status: "paused", activeStartedAt: null, focusSeconds: 240 }),
      expect.objectContaining({ id: side, status: "paused", activeStartedAt: null, focusSeconds: 180 }),
      expect.objectContaining({ id: planned, status: "planned", focusSeconds: 0 }),
    ];
    expect(await tasks(date)).toEqual(expect.arrayContaining(frozen));
    expect(await tasks(nextDate)).toMatchObject([{ id: future, status: "in_progress" }]);

    vi.setSystemTime(new Date(2026, 11, 23, 22, 6));
    const undone = await app.inject({ method: "POST", url: `/days/${date}/undo` });
    expect(undone.statusCode).toBe(200);
    expect(undone.json<DayState>().closed).toBe(false);
    expect(await tasks(date)).toEqual(expect.arrayContaining(frozen));
    expect((await app.inject(close)).statusCode).toBe(200);
    const events = await executionEvents();
    expect(events).toHaveLength(4);
    expect(events.slice(2)).toEqual(expect.arrayContaining([
      expect.objectContaining({ task_id: main, kind: "paused", occurred_at: settledAt.toISOString() }),
      expect.objectContaining({ task_id: side, kind: "paused", occurred_at: settledAt.toISOString() }),
    ]));

    vi.setSystemTime(new Date(2026, 11, 24, 9));
    const moved = await app.inject({ method: "POST", url: "/tasks/carryover", payload: { date: nextDate } });
    expect(moved.statusCode).toBe(200);
    expect(moved.json().tasks).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: main, scheduledDate: nextDate, status: "paused", focusSeconds: 240 }),
    ]));
    await taskAction(main, "resume");
    vi.setSystemTime(new Date(2026, 11, 24, 9, 0, 30));
    expect(await taskAction(main, "pause")).toMatchObject({ focusSeconds: 270 });
  });

  it("freezes at the automatic deadline even when the day first opens hours later", async () => {
    const { closeDueAt } = await dayState();
    const cutoff = Date.parse(closeDueAt);
    const main = await createTask("截止前的专注", "main");
    const side = await createTask("截止后由旧页面开始的专注", "side");
    vi.setSystemTime(cutoff - 30 * 60 * 1000);
    await taskAction(main, "start");
    const lateStart = new Date(cutoff + 30 * 60 * 1000);
    vi.setSystemTime(lateStart);
    await taskAction(side, "start");

    vi.setSystemTime(cutoff + 7 * 60 * 60 * 1000);
    expect(await dayState()).toMatchObject({ date: nextDate, closed: false });
    expect(await tasks(date)).toMatchObject([
      { id: main, status: "paused", activeStartedAt: null, focusSeconds: 1800 },
      { id: side, status: "paused", activeStartedAt: null, focusSeconds: 0 },
    ]);
    await dayState();
    expect(await executionEvents()).toMatchObject([
      { task_id: main, kind: "paused", occurred_at: closeDueAt },
      { task_id: side, kind: "paused", occurred_at: lateStart.toISOString() },
    ]);
  });
});
