import type { DatabaseSync } from "node:sqlite";

import type {
  ProgressSnapshot,
  Task,
  TaskSelfAssessment,
  TaskUpdateInput,
} from "@mainline/contracts";

import { OPEN_TASK_STATUSES_SQL } from "./domain/task-rules.js";
import { DailyTaskRepository } from "./repositories/daily-task-repository.js";
import { toTask, type DailyCounts, type NewDailyTask, type NewTask, type TaskRow } from "./repositories/task-mapper.js";
import { TaskOutcomeRepository } from "./repositories/task-outcome-repository.js";

export { getFocusedSeconds } from "./domain/task-rules.js";
export type { DailyCounts, NewDailyTask, NewTask };

export class TaskRepository {
  private readonly daily: DailyTaskRepository;
  private readonly outcomes: TaskOutcomeRepository;

  constructor(private readonly database: DatabaseSync) {
    const findById = (id: string) => this.findById(id);
    this.daily = new DailyTaskRepository(database, findById);
    this.outcomes = new TaskOutcomeRepository(database, findById);
  }

  transaction<T>(action: () => T): T {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      const result = action();
      this.database.exec("COMMIT");
      return result;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  listCarryoverCandidates(beforeDate: string): Task[] {
    const rows = this.database
      .prepare(`
        SELECT * FROM tasks
        WHERE scheduled_date < ? AND kind != 'daily' AND status IN ${OPEN_TASK_STATUSES_SQL}
        ORDER BY scheduled_date DESC, lane = 'main' DESC, created_at, id
      `)
      .all(beforeDate) as unknown as TaskRow[];

    return rows.map(toTask);
  }

  listByDate(scheduledDate: string): Task[] {
    const rows = this.database
      .prepare(
        `
          SELECT * FROM tasks
          WHERE scheduled_date = ?
          ORDER BY
            CASE lane
              WHEN 'main' THEN 0
              WHEN 'side' THEN 1
              WHEN 'growth' THEN 2
              ELSE 3
            END,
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

  findById(id: string): Task | undefined {
    const row = this.database.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as TaskRow | undefined;
    return row ? toTask(row) : undefined;
  }

  hasActiveMainForDate(scheduledDate: string, excludedTaskId?: string): boolean {
    const result = this.database
      .prepare(
        `
          SELECT 1 FROM tasks
          WHERE scheduled_date = ?
            AND lane = 'main'
            AND status IN ${OPEN_TASK_STATUSES_SQL}
            AND (? IS NULL OR id != ?)
          LIMIT 1
        `,
      )
      .get(scheduledDate, excludedTaskId ?? null, excludedTaskId ?? null);

    return Boolean(result);
  }

  create(task: NewTask): Task {
    this.database
      .prepare(
        `
          INSERT INTO tasks (
            id, title, details, goal_id, lane, form, kind, template_id,
            scheduled_date, time_block, daily_required, attribute, attribute_amount, instant_reward,
            completion_mode, experience_reward, experience_granted,
            reward_title, reward_status,
            penalty_kind, penalty_detail, penalty_amount, penalty_status, penalty_due_at,
            result_summary, self_assessment, result_submitted_at, incomplete_reason,
            status, created_at, updated_at, completed_at
          ) VALUES (
            ?, ?, ?, ?, ?, ?, 'side', NULL,
            ?, ?, 0, 'none', 0, '',
            ?, ?, 0,
            ?, ?,
            ?, ?, ?, ?, NULL,
            NULL, NULL, NULL, NULL,
            'planned', ?, ?, NULL
          )
        `,
      )
      .run(
        task.id,
        task.title,
        task.details,
        task.goalId,
        task.lane,
        task.form,
        task.scheduledDate,
        task.timeBlock,
        task.completionMode,
        task.experienceReward,
        task.rewardTitle,
        task.rewardTitle ? "locked" : "none",
        task.penaltyKind,
        task.penaltyDetail,
        task.penaltyAmount,
        task.penaltyKind === "none" ? "none" : "armed",
        task.createdAt,
        task.updatedAt,
      );

    return this.findById(task.id)!;
  }

  update(id: string, update: TaskUpdateInput, updatedAt: string): Task {
    const assignments: string[] = [];
    const values: Array<string | null> = [];

    if (update.title !== undefined) {
      assignments.push("title = ?");
      values.push(update.title);
    }
    if (update.details !== undefined) {
      assignments.push("details = ?");
      values.push(update.details);
    }
    if (update.goalId !== undefined) {
      assignments.push("goal_id = ?");
      values.push(update.goalId);
    }
    if (update.lane !== undefined) {
      assignments.push("lane = ?");
      values.push(update.lane);
    }
    if (update.form !== undefined) {
      assignments.push("form = ?");
      values.push(update.form);
    }
    if (update.scheduledDate !== undefined) {
      assignments.push("scheduled_date = ?");
      values.push(update.scheduledDate);
    }
    if (update.timeBlock !== undefined) {
      assignments.push("time_block = ?");
      values.push(update.timeBlock);
    }

    this.database
      .prepare(`UPDATE tasks SET ${assignments.join(", ")}, updated_at = ? WHERE id = ?`)
      .run(...values, updatedAt, id);

    return this.findById(id)!;
  }

  delete(id: string): void {
    this.database.prepare("DELETE FROM tasks WHERE id = ?").run(id);
  }

  listDailyByDate(scheduledDate: string): Task[] {
    return this.daily.listDailyByDate(scheduledDate);
  }

  findDailyInstance(templateId: string, scheduledDate: string): Task | undefined {
    return this.daily.findDailyInstance(templateId, scheduledDate);
  }

  listDailyTemplateIdsForDate(scheduledDate: string): Set<string> {
    return this.daily.listDailyTemplateIdsForDate(scheduledDate);
  }

  createDaily(task: NewDailyTask): Task {
    return this.daily.createDaily(task);
  }

  updatePlannedDaily(
    templateId: string,
    scheduledDate: string,
    fields: Parameters<DailyTaskRepository["updatePlannedDaily"]>[2],
    updatedAt: string,
  ): void {
    this.daily.updatePlannedDaily(templateId, scheduledDate, fields, updatedAt);
  }

  markDailyMissed(scheduledDate: string, reason: string, updatedAt: string): void {
    this.daily.markDailyMissed(scheduledDate, reason, updatedAt);
  }

  revertDailyMissed(scheduledDate: string, updatedAt: string): void {
    this.daily.revertDailyMissed(scheduledDate, updatedAt);
  }

  countDaily(scheduledDate: string): DailyCounts {
    return this.daily.countDaily(scheduledDate);
  }

  start(id: string, startedAt: string): Task {
    return this.outcomes.start(id, startedAt);
  }

  pause(id: string, focusSeconds: number, pausedAt: string): Task {
    return this.outcomes.pause(id, focusSeconds, pausedAt);
  }

  pauseRunningForDate(scheduledDate: string, pausedAt: string): void {
    this.outcomes.pauseRunningForDate(scheduledDate, pausedAt);
  }

  resume(id: string, resumedAt: string): Task {
    return this.outcomes.resume(id, resumedAt);
  }

  interrupt(id: string, reason: string, focusSeconds: number, interruptedAt: string): Task {
    return this.outcomes.interrupt(id, reason, focusSeconds, interruptedAt);
  }

  complete(id: string, completedAt: string, experienceGranted: number, focusSeconds: number): Task {
    return this.outcomes.complete(id, completedAt, experienceGranted, focusSeconds);
  }

  submitResult(
    id: string,
    summary: string,
    selfAssessment: TaskSelfAssessment,
    submittedAt: string,
    focusSeconds: number,
  ): Task {
    return this.outcomes.submitResult(id, summary, selfAssessment, submittedAt, focusSeconds);
  }

  markIncomplete(
    id: string,
    reason: string | null,
    penaltyDueAt: string | null,
    updatedAt: string,
    focusSeconds: number,
  ): Task {
    return this.outcomes.markIncomplete(id, reason, penaltyDueAt, updatedAt, focusSeconds);
  }

  claimReward(id: string, updatedAt: string): Task {
    return this.outcomes.claimReward(id, updatedAt);
  }

  fulfillPenalty(id: string, updatedAt: string): Task {
    return this.outcomes.fulfillPenalty(id, updatedAt);
  }

  getProgress(): ProgressSnapshot {
    return this.outcomes.getProgress();
  }
}
