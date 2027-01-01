import type { DatabaseSync } from "node:sqlite";

import type { Task } from "@mainline/contracts";

import { toTask, type DailyCounts, type NewDailyTask, type TaskRow } from "./task-mapper.js";

export class DailyTaskRepository {
  constructor(
    private readonly database: DatabaseSync,
    private readonly findById: (id: string) => Task | undefined,
  ) {}

  listDailyByDate(scheduledDate: string): Task[] {
    const rows = this.database
      .prepare(
        `
          SELECT * FROM tasks
          WHERE kind = 'daily' AND scheduled_date = ?
          ORDER BY
            CASE time_block
              WHEN 'morning' THEN 0
              WHEN 'afternoon' THEN 1
              WHEN 'evening' THEN 2
              ELSE 3
            END,
            created_at ASC
        `,
      )
      .all(scheduledDate) as unknown as TaskRow[];

    return rows.map(toTask);
  }

  findDailyInstance(templateId: string, scheduledDate: string): Task | undefined {
    const row = this.database
      .prepare("SELECT * FROM tasks WHERE template_id = ? AND scheduled_date = ?")
      .get(templateId, scheduledDate) as TaskRow | undefined;

    return row ? toTask(row) : undefined;
  }

  listDailyTemplateIdsForDate(scheduledDate: string): Set<string> {
    const rows = this.database
      .prepare("SELECT template_id FROM tasks WHERE scheduled_date = ? AND template_id IS NOT NULL")
      .all(scheduledDate) as Array<{ template_id: string }>;

    return new Set(rows.map((row) => row.template_id));
  }

  createDaily(task: NewDailyTask): Task {
    this.database
      .prepare(
        `
          INSERT INTO tasks (
            id, title, details, goal_id, lane, form, kind, template_id,
            scheduled_date, time_block, daily_required, attribute, attribute_amount, instant_reward,
            completion_mode, experience_reward, experience_granted,
            reward_title, reward_status,
            penalty_kind, penalty_detail, penalty_amount, penalty_status, penalty_due_at,
            status, created_at, updated_at, completed_at
          ) VALUES (
            ?, ?, ?, NULL, 'routine', 'routine', 'daily', ?,
            ?, ?, ?, ?, ?, ?,
            'direct', ?, 0,
            '', 'none',
            'none', '', NULL, 'none', NULL,
            'planned', ?, ?, NULL
          )
        `,
      )
      .run(
        task.id,
        task.title,
        task.details,
        task.templateId,
        task.scheduledDate,
        task.timeBlock,
        task.required ? 1 : 0,
        task.attribute,
        task.attributeAmount,
        task.instantReward,
        task.experienceReward,
        task.createdAt,
        task.updatedAt,
      );

    return this.findById(task.id)!;
  }

  updatePlannedDaily(
    templateId: string,
    scheduledDate: string,
    fields: {
      title: string;
      details: string;
      required: boolean;
      attribute: Task["attribute"];
      attributeAmount: number;
      instantReward: string;
    },
    updatedAt: string,
  ): void {
    this.database
      .prepare(
        `
          UPDATE tasks
          SET title = ?, details = ?, daily_required = ?, attribute = ?,
              attribute_amount = ?, instant_reward = ?, updated_at = ?
          WHERE template_id = ? AND scheduled_date = ? AND status = 'planned'
        `,
      )
      .run(
        fields.title,
        fields.details,
        fields.required ? 1 : 0,
        fields.attribute,
        fields.attributeAmount,
        fields.instantReward,
        updatedAt,
        templateId,
        scheduledDate,
      );
  }

  markDailyMissed(scheduledDate: string, reason: string, updatedAt: string): void {
    this.database
      .prepare(
        `
          UPDATE tasks
          SET status = 'incomplete', incomplete_reason = ?, updated_at = ?
          WHERE kind = 'daily' AND scheduled_date = ?
            AND status NOT IN ('completed', 'incomplete')
        `,
      )
      .run(reason, updatedAt, scheduledDate);
  }

  revertDailyMissed(scheduledDate: string, updatedAt: string): void {
    this.database
      .prepare(
        `
          UPDATE tasks
          SET status = 'planned', incomplete_reason = NULL, updated_at = ?
          WHERE kind = 'daily' AND scheduled_date = ?
            AND status = 'incomplete'
            AND incomplete_reason IN ('睡前未完成', '请假', '病假')
        `,
      )
      .run(updatedAt, scheduledDate);
  }

  countDaily(scheduledDate: string): DailyCounts {
    const result = this.database
      .prepare(
        `
          SELECT
            COUNT(*) AS total,
            COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
            COALESCE(SUM(CASE WHEN daily_required = 1 THEN 1 ELSE 0 END), 0) AS required_total,
            COALESCE(SUM(CASE WHEN daily_required = 1 AND status = 'completed' THEN 1 ELSE 0 END), 0) AS required_completed
          FROM tasks
          WHERE kind = 'daily' AND scheduled_date = ?
        `,
      )
      .get(scheduledDate) as {
      total: number;
      completed: number;
      required_total: number;
      required_completed: number;
    };

    return {
      total: result.total,
      completed: result.completed,
      requiredTotal: result.required_total,
      requiredCompleted: result.required_completed,
    };
  }
}
