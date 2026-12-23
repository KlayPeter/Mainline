import type { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";

import type {
  ProgressSnapshot,
  Task,
  TaskCompletionMode,
  TaskCreateInput,
  TaskPenaltyKind,
  TaskSelfAssessment,
  TaskUpdateInput,
} from "@mainline/contracts";

interface TaskRow {
  id: string;
  title: string;
  details: string;
  goal_id: string | null;
  lane: Task["lane"];
  form: Task["form"];
  kind: Task["kind"];
  template_id: string | null;
  scheduled_date: string;
  time_block: Task["timeBlock"];
  completion_mode: Task["completionMode"];
  daily_required: number;
  attribute: Task["attribute"];
  attribute_amount: number;
  instant_reward: string;
  experience_reward: number;
  experience_granted: number;
  reward_title: string;
  reward_status: Task["rewardStatus"];
  penalty_kind: Task["penaltyKind"];
  penalty_detail: string;
  penalty_amount: number | null;
  penalty_status: Task["penaltyStatus"];
  penalty_due_at: string | null;
  result_summary: string | null;
  self_assessment: Task["selfAssessment"];
  result_submitted_at: string | null;
  incomplete_reason: string | null;
  started_at: string | null;
  active_started_at: string | null;
  focus_seconds: number;
  interruption_count: number;
  status: Task["status"];
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

interface NewTask extends Omit<TaskCreateInput, "goalId" | "penaltyAmount"> {
  id: string;
  goalId: string | null;
  completionMode: TaskCompletionMode;
  experienceReward: number;
  rewardTitle: string;
  penaltyKind: TaskPenaltyKind;
  penaltyDetail: string;
  penaltyAmount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface NewDailyTask {
  id: string;
  title: string;
  details: string;
  templateId: string;
  scheduledDate: string;
  timeBlock: Task["timeBlock"];
  required: boolean;
  attribute: Task["attribute"];
  attributeAmount: number;
  instantReward: string;
  experienceReward: number;
  createdAt: string;
  updatedAt: string;
}

export interface DailyCounts {
  total: number;
  completed: number;
  requiredTotal: number;
  requiredCompleted: number;
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    details: row.details,
    goalId: row.goal_id,
    lane: row.lane,
    form: row.form,
    kind: row.kind,
    templateId: row.template_id,
    scheduledDate: row.scheduled_date,
    timeBlock: row.time_block,
    completionMode: row.completion_mode,
    dailyRequired: row.daily_required === 1,
    attribute: row.attribute,
    attributeAmount: row.attribute_amount,
    instantReward: row.instant_reward,
    experienceReward: row.experience_reward,
    experienceGranted: row.experience_granted,
    rewardTitle: row.reward_title,
    rewardStatus: row.reward_status,
    penaltyKind: row.penalty_kind,
    penaltyDetail: row.penalty_detail,
    penaltyAmount: row.penalty_amount,
    penaltyStatus: row.penalty_status,
    penaltyDueAt: row.penalty_due_at,
    resultSummary: row.result_summary,
    selfAssessment: row.self_assessment,
    resultSubmittedAt: row.result_submitted_at,
    incompleteReason: row.incomplete_reason,
    startedAt: row.started_at,
    activeStartedAt: row.active_started_at,
    focusSeconds: row.focus_seconds,
    interruptionCount: row.interruption_count,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  };
}

export function getFocusedSeconds(task: Task, now: Date): number {
  if (!task.activeStartedAt) {
    return task.focusSeconds;
  }

  const activeStartedAt = new Date(task.activeStartedAt).getTime();

  if (Number.isNaN(activeStartedAt)) {
    return task.focusSeconds;
  }

  return task.focusSeconds + Math.max(0, Math.floor((now.getTime() - activeStartedAt) / 1000));
}

const openTaskStatuses = "('planned', 'in_progress', 'paused', 'interrupted', 'pending_resolution')";

export class TaskRepository {
  constructor(private readonly database: DatabaseSync) {}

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

  listCarryoverCandidates(scheduledDate: string): Task[] {
    const rows = this.database
      .prepare(`
        SELECT * FROM tasks
        WHERE scheduled_date = ? AND kind != 'daily' AND status IN ${openTaskStatuses}
        ORDER BY lane = 'main' DESC, created_at, id
      `)
      .all(scheduledDate) as unknown as TaskRow[];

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
            AND status IN ${openTaskStatuses}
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

  markIncomplete(id: string, reason: string | null, penaltyDueAt: string | null, updatedAt: string, focusSeconds: number): Task {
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

  delete(id: string): void {
    this.database.prepare("DELETE FROM tasks WHERE id = ?").run(id);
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
