import type { DatabaseSync } from "node:sqlite";

import type { DailyAttribute, DailyTaskTemplate } from "@mainline/contracts";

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

export class DailyTemplateRepository {
  constructor(private readonly database: DatabaseSync) {}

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
}
