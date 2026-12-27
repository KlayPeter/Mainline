import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import type { StatsSnapshot, WeeklyReview } from "@mainline/contracts";

import { getLocalDateFromIso, localDateTimeIso } from "../daily/time.js";
import { computeLevelProgress } from "./domain/level-rules.js";

export type StatName =
  | "mood"
  | "health"
  | "technique_knowledge"
  | "technique_sport"
  | "technique_other"
  | "knowledge"
  | "experience"
  | "points";

export interface StatGrant {
  stat: StatName;
  amount: number;
}

export interface GrantOptions {
  createdAt: string;
  note?: string;
}

type StatTotals = Partial<Record<StatName, number>>;

function value(totals: StatTotals, stat: StatName): number {
  return totals[stat] ?? 0;
}

function nonNegative(input: number): number {
  return Math.max(0, Math.round(input));
}

function clampMood(input: number): number {
  return Math.min(100, Math.max(0, Math.round(input)));
}

export class StatsRepository {
  constructor(private readonly database: DatabaseSync) {}

  getWeeklyMainTasks(weekStart: string, weekEnd: string): WeeklyReview["mainTasks"] {
    const rows = this.database.prepare(`
      SELECT id, title, scheduled_date AS scheduledDate, status, completed_at AS completedAt
      FROM tasks
      WHERE lane = 'main' AND kind != 'daily'
        AND (
          scheduled_date BETWEEN ? AND ?
          OR (status = 'completed' AND julianday(completed_at) >= julianday(?) AND julianday(completed_at) < julianday(?))
        )
      ORDER BY scheduled_date DESC, created_at DESC, id
    `).all(weekStart, weekEnd, localDateTimeIso(weekStart), localDateTimeIso(weekEnd, 1)) as
      Omit<WeeklyReview["mainTasks"][number], "completedDate">[];

    return rows.map((task) => ({
      ...task,
      completedDate: task.completedAt ? getLocalDateFromIso(task.completedAt) : null,
    }));
  }

  getWeeklyGoalProgress(weekStart: string, weekEnd: string): WeeklyReview["goalProgress"] {
    return this.database.prepare(`
      WITH event_bounds AS (
        SELECT goal_id, MIN(id) AS first_id, MAX(id) AS last_id
        FROM goal_progress_events
        WHERE date BETWEEN ? AND ?
        GROUP BY goal_id
      )
      SELECT goal.id AS goalId, goal.title, goal.metric,
        first_event.before_value AS startValue, last_event.after_value AS endValue,
        last_event.after_value - first_event.before_value AS delta
      FROM event_bounds
      JOIN goals AS goal ON goal.id = event_bounds.goal_id
      JOIN goal_progress_events AS first_event ON first_event.id = event_bounds.first_id
      JOIN goal_progress_events AS last_event ON last_event.id = event_bounds.last_id
      ORDER BY event_bounds.last_id DESC
    `).all(weekStart, weekEnd) as WeeklyReview["goalProgress"];
  }

  grant(
    sourceType: string,
    sourceId: string,
    grants: StatGrant[],
    options: GrantOptions,
  ): void {
    const statement = this.database.prepare(
      `
        INSERT INTO stat_ledger (id, source_type, source_id, stat, amount, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (source_type, source_id, stat) DO NOTHING
      `,
    );

    for (const grant of grants) {
      if (grant.amount === 0) {
        continue;
      }

      statement.run(
        randomUUID(),
        sourceType,
        sourceId,
        grant.stat,
        Math.round(grant.amount),
        options.note ?? "",
        options.createdAt,
      );
    }
  }

  deleteBySource(sourceType: string, sourceId: string): void {
    this.database
      .prepare("DELETE FROM stat_ledger WHERE source_type = ? AND source_id = ?")
      .run(sourceType, sourceId);
  }

  getMood(): number {
    return clampMood(60 + this.sum("mood"));
  }

  getStats(): StatsSnapshot {
    const totals = this.sumAll();
    const techniqueKnowledge = nonNegative(value(totals, "technique_knowledge"));
    const techniqueSport = nonNegative(value(totals, "technique_sport"));
    const techniqueOther = nonNegative(value(totals, "technique_other"));
    const experience = nonNegative(this.getTaskExperience() + value(totals, "experience"));
    const progress = computeLevelProgress(experience);

    return {
      mood: clampMood(60 + value(totals, "mood")),
      health: nonNegative(value(totals, "health")),
      technique: {
        total: techniqueKnowledge + techniqueSport + techniqueOther,
        knowledge: techniqueKnowledge,
        sport: techniqueSport,
        other: techniqueOther,
      },
      knowledge: nonNegative(value(totals, "knowledge")),
      experience,
      points: nonNegative(value(totals, "points")),
      level: progress.level,
      currentLevelExp: progress.currentLevelExp,
      nextLevelExp: progress.nextLevelExp,
    };
  }

  private sum(stat: StatName): number {
    const result = this.database
      .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM stat_ledger WHERE stat = ?")
      .get(stat) as { total: number };

    return result.total;
  }

  private sumAll(): StatTotals {
    const rows = this.database
      .prepare("SELECT stat, COALESCE(SUM(amount), 0) AS total FROM stat_ledger GROUP BY stat")
      .all() as Array<{ stat: StatName; total: number }>;

    const totals: StatTotals = {};

    for (const row of rows) {
      totals[row.stat] = row.total;
    }

    return totals;
  }

  private getTaskExperience(): number {
    const result = this.database
      .prepare("SELECT COALESCE(SUM(experience_granted), 0) AS total FROM tasks WHERE status = 'completed'")
      .get() as { total: number };

    return result.total;
  }
}
