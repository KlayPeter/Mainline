import type { BackupDocument, WeeklyReview } from "@mainline/contracts";
import { afterEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import { localDateTimeIso } from "../daily/time.js";

type App = ReturnType<typeof createApp>;
const apps: App[] = [];

function openStore(now: () => Date) {
  const app = createApp({ databasePath: ":memory:", now });
  apps.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

async function readWeekly(app: App): Promise<WeeklyReview> {
  const response = await app.inject({ method: "GET", url: "/stats/weekly-review" });
  expect(response.statusCode, response.body).toBe(200);
  return response.json();
}

async function downloadBackup(app: App): Promise<BackupDocument> {
  return (await app.inject({ method: "GET", url: "/system/backup" })).json();
}

async function restoreBackup(app: App, backup: BackupDocument) {
  const result = await app.inject({ method: "POST", url: "/system/backup/restore", payload: backup });
  expect(result.statusCode, result.body).toBe(200);
}

describe("weekly review", () => {
  it("shows scheduled and completed main tasks once and rolls the report over on Monday", async () => {
    let now = new Date(2026, 11, 27, 22);
    const app = openStore(() => now);
    const tasks = [
      ["上周安排的主线", "2026-12-20", "main", "2026-12-21"],
      ["本周完成的主线", "2026-12-24", "main", "2026-12-24"],
      ["本周日安排的主线", "2026-12-27", "main", null],
      ["本周支线", "2026-12-27", "side", "2026-12-27"],
      ["下周一的主线", "2026-12-28", "main", null],
    ] as const;
    for (const [title, scheduledDate, lane] of tasks) {
      const created = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title, details: "", lane, form: "one_off", scheduledDate, timeBlock: "morning" },
      });
      expect(created.statusCode, created.body).toBe(201);
    }

    const backup = await downloadBackup(app);
    const completionDates = new Map<string, string | null>(tasks.map(([title, , , date]) => [title, date]));
    for (const task of backup.data.tasks) {
      const date = completionDates.get(String(task.title));
      if (date) {
        task.status = "completed";
        task.completed_at = localDateTimeIso(date, 0, 17);
      }
    }
    await restoreBackup(app, backup);

    const sunday = await readWeekly(app);
    expect(sunday).toMatchObject({ weekStart: "2026-12-21", weekEnd: "2026-12-27", completedMainTasks: 2, goalProgress: [] });
    expect(sunday.mainTasks).toMatchObject([
      { title: "本周日安排的主线", status: "planned", completedDate: null },
      { title: "本周完成的主线", status: "completed", completedDate: "2026-12-24" },
      { title: "上周安排的主线", status: "completed", completedDate: "2026-12-21" },
    ]);

    const extended = await app.inject({ method: "POST", url: "/days/2026-12-27/extend" });
    expect(extended.statusCode, extended.body).toBe(200);
    now = new Date(2026, 11, 28, 0, 15);
    expect(await readWeekly(app)).toEqual(sunday);

    now = new Date(2026, 11, 28, 8);
    expect(await readWeekly(app)).toMatchObject({
      weekStart: "2026-12-28",
      weekEnd: "2027-01-03",
      completedMainTasks: 0,
      mainTasks: [{ title: "下周一的主线" }],
    });
  });

  it("keeps legacy progress as a baseline and preserves this week's net progress through backup", async () => {
    let now = new Date(2026, 11, 23, 12);
    const app = openStore(() => now);
    const chapter = await app.inject({
      method: "POST",
      url: "/chapters",
      payload: { domain: "career", title: "作品集", description: "", startedOn: "2026-12-14" },
    });
    expect(chapter.statusCode, chapter.body).toBe(201);
    const goal = await app.inject({
      method: "POST",
      url: "/goals",
      payload: { chapterId: chapter.json().id, title: "整理案例", definition: "", metric: "个", targetValue: 10 },
    });
    expect(goal.statusCode, goal.body).toBe(201);
    const goalId = goal.json().id as string;

    const legacy = await downloadBackup(app);
    delete legacy.data.goalProgressEvents;
    delete legacy.data.goals[0].archived_at;
    legacy.data.goals[0].current_value = 4;
    await restoreBackup(app, legacy);
    expect((await readWeekly(app)).goalProgress).toEqual([]);

    for (const currentValue of [6, 8, 7, 7]) {
      const response = await app.inject({ method: "POST", url: `/goals/${goalId}/progress`, payload: { currentValue } });
      expect(response.statusCode, response.body).toBe(200);
    }
    const archived = await app.inject({ method: "PATCH", url: `/goals/${goalId}/archive`, payload: { archived: true } });
    expect(archived.statusCode, archived.body).toBe(200);

    const current = await downloadBackup(app);
    expect(current.data.goalProgressEvents).toHaveLength(3);
    const restored = openStore(() => now);
    await restoreBackup(restored, current);
    expect((await readWeekly(restored)).goalProgress).toEqual([
      { goalId, title: "整理案例", metric: "个", startValue: 4, endValue: 7, delta: 3 },
    ]);
    expect((await downloadBackup(restored)).data.goals[0].archived_at).toEqual(current.data.goals[0].archived_at);

    now = new Date(2026, 11, 28, 8);
    expect((await readWeekly(restored)).goalProgress).toEqual([]);
  });
});
