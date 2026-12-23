import type { DatabaseSync } from "node:sqlite";

import type {
  DailyAttribute,
  DailyTaskTemplate,
  DayMode,
} from "@mainline/contracts";

interface DailyTemplateRow {
  id: string;
  title: string;
  details: string;
  window_start: string | null;
  window_end: string | null;
  target_minutes: number | null;
  required: number;
  attribute: DailyAttribute;
  attribute_amount: number;
  instant_reward: string;
  active: number;
  starts_on: string;
  created_at: string;
  updated_at: string;
}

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

export interface NormalizedDailyTemplate {
  title: string;
  details: string;
  windowStart: string | null;
  windowEnd: string | null;
  targetMinutes: number | null;
  required: boolean;
  attribute: DailyAttribute;
  attributeAmount: number;
  instantReward: string;
  active: boolean;
  startsOn: string;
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

function toTemplate(row: DailyTemplateRow): DailyTaskTemplate {
  return {
    id: row.id,
    title: row.title,
    details: row.details,
    windowStart: row.window_start,
    windowEnd: row.window_end,
    targetMinutes: row.target_minutes,
    required: row.required === 1,
    attribute: row.attribute,
    attributeAmount: row.attribute_amount,
    instantReward: row.instant_reward,
    active: row.active === 1,
    startsOn: row.starts_on,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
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

export class DailyRepository {
  constructor(private readonly database: DatabaseSync) {}

  transaction<T>(work: () => T): T {
    this.database.exec("BEGIN IMMEDIATE");

    try {
      const result = work();
      this.database.exec("COMMIT");
      return result;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  listTemplates(): DailyTaskTemplate[] {
    const rows = this.database
      .prepare("SELECT * FROM daily_task_templates ORDER BY created_at ASC")
      .all() as unknown as DailyTemplateRow[];

    return rows.map(toTemplate);
  }

  findTemplate(id: string): DailyTaskTemplate | undefined {
    const row = this.database
      .prepare("SELECT * FROM daily_task_templates WHERE id = ?")
      .get(id) as DailyTemplateRow | undefined;

    return row ? toTemplate(row) : undefined;
  }

  createTemplate(
    id: string,
    template: NormalizedDailyTemplate,
    createdAt: string,
  ): DailyTaskTemplate {
    this.database
      .prepare(
        `
          INSERT INTO daily_task_templates (
            id, title, details, window_start, window_end, target_minutes,
            required, attribute, attribute_amount, instant_reward, active,
            starts_on, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        id,
        template.title,
        template.details,
        template.windowStart,
        template.windowEnd,
        template.targetMinutes,
        template.required ? 1 : 0,
        template.attribute,
        template.attributeAmount,
        template.instantReward,
        template.active ? 1 : 0,
        template.startsOn,
        createdAt,
        createdAt,
      );

    return this.findTemplate(id)!;
  }

  updateTemplate(
    id: string,
    template: NormalizedDailyTemplate,
    updatedAt: string,
  ): DailyTaskTemplate {
    this.database
      .prepare(
        `
          UPDATE daily_task_templates
          SET title = ?, details = ?, window_start = ?, window_end = ?,
              target_minutes = ?, required = ?, attribute = ?, attribute_amount = ?,
              instant_reward = ?, active = ?, updated_at = ?
          WHERE id = ?
        `,
      )
      .run(
        template.title,
        template.details,
        template.windowStart,
        template.windowEnd,
        template.targetMinutes,
        template.required ? 1 : 0,
        template.attribute,
        template.attributeAmount,
        template.instantReward,
        template.active ? 1 : 0,
        updatedAt,
        id,
      );

    return this.findTemplate(id)!;
  }

  deactivateTemplate(id: string, updatedAt: string): void {
    this.database
      .prepare("UPDATE daily_task_templates SET active = 0, updated_at = ? WHERE id = ?")
      .run(updatedAt, id);
  }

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
      .prepare("SELECT COUNT(*) AS count FROM days WHERE mode = 'leave' AND date LIKE ?")
      .get(`${month}-%`) as { count: number };

    return result.count;
  }
}
