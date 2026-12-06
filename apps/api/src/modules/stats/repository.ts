import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import type { StatsSnapshot } from "@mainline/contracts";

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
