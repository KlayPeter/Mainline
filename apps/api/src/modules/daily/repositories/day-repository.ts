import type { DatabaseSync } from "node:sqlite";

import type { DayMode } from "@mainline/contracts";

interface DayRow {
  date: string;
  close_due_at: string;
  extension_count: number;
  closed_at: string | null;
  mode: DayMode | null;
  leave_reason: string | null;
  required_total: number | null;
  required_completed: number | null;
  daily_total: number | null;
  daily_completed: number | null;
  created_at: string;
}

export interface DayRecord {
  date: string;
  closeDueAt: string;
  extensionCount: number;
  closedAt: string | null;
  mode: DayMode | null;
  leaveReason: string | null;
  requiredTotal: number;
  requiredCompleted: number;
  dailyTotal: number;
  dailyCompleted: number;
  createdAt: string;
}

export interface DayCloseResult {
  date: string;
  mode: DayMode;
  closedAt: string;
  leaveReason: string | null;
  requiredTotal: number;
  requiredCompleted: number;
  dailyTotal: number;
  dailyCompleted: number;
}

function toDay(row: DayRow): DayRecord {
  return {
    date: row.date,
    closeDueAt: row.close_due_at,
    extensionCount: row.extension_count,
    closedAt: row.closed_at,
    mode: row.mode,
    leaveReason: row.leave_reason,
    requiredTotal: row.required_total ?? 0,
    requiredCompleted: row.required_completed ?? 0,
    dailyTotal: row.daily_total ?? 0,
    dailyCompleted: row.daily_completed ?? 0,
    createdAt: row.created_at,
  };
}

export class DayRepository {
  constructor(private readonly database: DatabaseSync) {}

  findDay(date: string): DayRecord | undefined {
    const row = this.database.prepare("SELECT * FROM days WHERE date = ?").get(date) as
      | DayRow
      | undefined;

    return row ? toDay(row) : undefined;
  }

  latestDay(): DayRecord | undefined {
    const row = this.database
      .prepare("SELECT * FROM days ORDER BY date DESC LIMIT 1")
      .get() as DayRow | undefined;

    return row ? toDay(row) : undefined;
  }

  createDay(date: string, closeDueAt: string, createdAt: string): DayRecord {
    this.database
      .prepare(
        `
          INSERT INTO days (date, close_due_at, extension_count, created_at)
          VALUES (?, ?, 0, ?)
        `,
      )
      .run(date, closeDueAt, createdAt);

    return this.findDay(date)!;
  }

  extendDay(date: string, closeDueAt: string, extensionCount: number): void {
    this.database
      .prepare("UPDATE days SET close_due_at = ?, extension_count = ? WHERE date = ?")
      .run(closeDueAt, extensionCount, date);
  }

  closeDay(date: string, result: DayCloseResult): void {
    this.database
      .prepare(
        `
          UPDATE days
          SET closed_at = ?, mode = ?, leave_reason = ?, required_total = ?,
              required_completed = ?, daily_total = ?, daily_completed = ?
          WHERE date = ?
        `,
      )
      .run(
        result.closedAt,
        result.mode,
        result.leaveReason,
        result.requiredTotal,
        result.requiredCompleted,
        result.dailyTotal,
        result.dailyCompleted,
        date,
      );
  }

  reopenDay(date: string, closeDueAt: string): void {
    this.database
      .prepare(
        `
          UPDATE days
          SET close_due_at = ?, closed_at = NULL, mode = NULL, leave_reason = NULL,
              required_total = NULL, required_completed = NULL,
              daily_total = NULL, daily_completed = NULL
          WHERE date = ?
        `,
      )
      .run(closeDueAt, date);
  }

  countLeaveDays(month: string): number {
    const result = this.database
      .prepare("SELECT COUNT(*) AS count FROM days WHERE mode = 'leave' AND date >= ? AND date <= ?")
      .get(`${month}-01`, `${month}-31`) as { count: number };

    return result.count;
  }
}
