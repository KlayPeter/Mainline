import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import type { ProgressSnapshot, Task, TaskSelfAssessment } from "@mainline/contracts";

import { getFocusedSeconds } from "../domain/task-rules.js";
import { toTask, type TaskRow } from "./task-mapper.js";

export class TaskOutcomeRepository {
  constructor(
    private readonly database: DatabaseSync,
    private readonly findById: (id: string) => Task | undefined,
  ) {}

  start(id: string, startedAt: string): Task {
    this.database
      .prepare(`
        UPDATE tasks
        SET status = 'in_progress',
            started_at = COALESCE(started_at, ?),
            active_started_at = ?,
            updated_at = ?
        WHERE id = ?
      `)
      .run(startedAt, startedAt, startedAt, id);

    return this.findById(id)!;
  }

  pause(id: string, focusSeconds: number, pausedAt: string): Task {
    this.database
      .prepare(`
        UPDATE tasks
        SET status = 'paused', active_started_at = NULL, focus_seconds = ?, updated_at = ?
        WHERE id = ?
      `)
      .run(focusSeconds, pausedAt, id);
    this.addExecutionEvent(id, "paused", null, pausedAt);
    return this.findById(id)!;
  }

  pauseRunningForDate(scheduledDate: string, pausedAt: string): void {
    const rows = this.database
      .prepare("SELECT * FROM tasks WHERE scheduled_date = ? AND kind != 'daily' AND status = 'in_progress'")
      .all(scheduledDate) as unknown as TaskRow[];
    const cutoff = new Date(pausedAt);

    for (const row of rows) {
      const task = toTask(row);
      const eventAt = task.activeStartedAt && Date.parse(task.activeStartedAt) > cutoff.getTime()
        ? task.activeStartedAt
        : pausedAt;
      this.pause(task.id, getFocusedSeconds(task, cutoff), eventAt);
    }
  }

  resume(id: string, resumedAt: string): Task {
    this.database
      .prepare("UPDATE tasks SET status = 'in_progress', active_started_at = ?, updated_at = ? WHERE id = ?")
      .run(resumedAt, resumedAt, id);
    this.addExecutionEvent(id, "resumed", null, resumedAt);
    return this.findById(id)!;
  }

  interrupt(id: string, reason: string, focusSeconds: number, interruptedAt: string): Task {
    this.database
      .prepare(`
        UPDATE tasks
        SET status = 'interrupted', active_started_at = NULL, focus_seconds = ?,
            interruption_count = interruption_count + 1, updated_at = ?
        WHERE id = ?
      `)
      .run(focusSeconds, interruptedAt, id);
    this.addExecutionEvent(id, "interrupted", reason, interruptedAt);
    return this.findById(id)!;
  }

  complete(id: string, completedAt: string, experienceGranted: number, focusSeconds: number): Task {
    this.database
      .prepare(
        `
          UPDATE tasks
          SET status = 'completed',
              completed_at = ?,
              active_started_at = NULL,
              focus_seconds = ?,
              experience_granted = ?,
              reward_status = CASE WHEN reward_status = 'locked' THEN 'available' ELSE reward_status END,
              updated_at = ?
          WHERE id = ?
        `,
      )
      .run(completedAt, focusSeconds, experienceGranted, completedAt, id);

    return this.findById(id)!;
  }

  submitResult(
    id: string,
    summary: string,
    selfAssessment: TaskSelfAssessment,
    submittedAt: string,
    focusSeconds: number,
  ): Task {
    this.database
      .prepare(
        `
          UPDATE tasks
          SET status = 'pending_resolution',
              result_summary = ?,
              self_assessment = ?,
              result_submitted_at = ?,
              active_started_at = NULL,
              focus_seconds = ?,
              updated_at = ?
          WHERE id = ?
        `,
      )
      .run(summary, selfAssessment, submittedAt, focusSeconds, submittedAt, id);

    return this.findById(id)!;
  }

  markIncomplete(
    id: string,
    reason: string | null,
    penaltyDueAt: string | null,
    updatedAt: string,
    focusSeconds: number,
  ): Task {
    this.database
      .prepare(
        `
          UPDATE tasks
          SET status = 'incomplete',
              incomplete_reason = ?,
              reward_status = CASE WHEN reward_status = 'locked' THEN 'forfeited' ELSE reward_status END,
              penalty_status = CASE WHEN penalty_status = 'armed' THEN 'pending' ELSE penalty_status END,
              penalty_due_at = CASE WHEN penalty_status = 'armed' THEN ? ELSE penalty_due_at END,
              active_started_at = NULL,
              focus_seconds = ?,
              updated_at = ?
          WHERE id = ?
        `,
      )
      .run(reason, penaltyDueAt, focusSeconds, updatedAt, id);

    return this.findById(id)!;
  }

  claimReward(id: string, updatedAt: string): Task {
    this.database
      .prepare("UPDATE tasks SET reward_status = 'claimed', updated_at = ? WHERE id = ?")
      .run(updatedAt, id);

    return this.findById(id)!;
  }

  fulfillPenalty(id: string, updatedAt: string): Task {
    this.database
      .prepare("UPDATE tasks SET penalty_status = 'fulfilled', updated_at = ? WHERE id = ?")
      .run(updatedAt, id);

    return this.findById(id)!;
  }

  getProgress(): ProgressSnapshot {
    const experienceResult = this.database
      .prepare("SELECT COALESCE(SUM(experience_granted), 0) AS experience FROM tasks WHERE status = 'completed'")
      .get() as { experience: number };
    const availableRewards = this.database
      .prepare(
        `
          SELECT id AS taskId, title AS taskTitle, reward_title AS rewardTitle
          FROM tasks
          WHERE reward_status = 'available'
          ORDER BY completed_at DESC
        `,
      )
      .all() as ProgressSnapshot["availableRewards"];
    const pendingPenalties = this.database
      .prepare(
        `
          SELECT id AS taskId, title AS taskTitle, penalty_kind AS kind,
                 penalty_detail AS detail, penalty_amount AS amount, penalty_due_at AS dueAt
          FROM tasks
          WHERE penalty_status = 'pending'
          ORDER BY penalty_due_at ASC
        `,
      )
      .all() as ProgressSnapshot["pendingPenalties"];

    return { experience: experienceResult.experience, availableRewards, pendingPenalties };
  }

  private addExecutionEvent(
    taskId: string,
    kind: "paused" | "resumed" | "interrupted",
    reason: string | null,
    occurredAt: string,
  ): void {
    this.database
      .prepare("INSERT INTO task_execution_events (id, task_id, kind, reason, occurred_at) VALUES (?, ?, ?, ?, ?)")
      .run(randomUUID(), taskId, kind, reason, occurredAt);
  }
}
