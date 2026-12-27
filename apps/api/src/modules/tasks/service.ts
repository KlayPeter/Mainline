import { randomUUID } from "node:crypto";

import type {
  DayState,
  ProgressSnapshot,
  Task,
  TaskCarryoverInput,
  TaskCarryoverResponse,
  TaskCreateInput,
  TaskDateQuery,
  TaskIncompleteInput,
  TaskInterruptionInput,
  TaskListResponse,
  TaskResultSubmissionInput,
  TaskUpdateInput,
} from "@mainline/contracts";

import type { GoalRepository } from "../goals/repository.js";
import {
  assertCalendarDate,
  getFocusedSeconds,
  getLocalDate,
  normalizeCreateInput,
  normalizeUpdateInput,
} from "./domain/task-rules.js";
import { TaskDomainError } from "./errors.js";
import type { TaskRepository } from "./repository.js";
import { TaskCarryoverService } from "./services/task-carryover-service.js";
import { TaskOutcomeService } from "./services/task-outcome-service.js";

export class TaskService {
  private readonly outcomes: TaskOutcomeService;
  private readonly carryoverService: TaskCarryoverService;

  constructor(
    private readonly repository: TaskRepository,
    private readonly goalRepository: GoalRepository,
  ) {
    this.outcomes = new TaskOutcomeService(repository);
    this.carryoverService = new TaskCarryoverService(repository);
  }

  list(query: TaskDateQuery): TaskListResponse {
    const scheduledDate = query.date ?? getLocalDate();
    assertCalendarDate(scheduledDate);

    return { tasks: this.repository.listByDate(scheduledDate) };
  }

  previewCarryover(date: string, day: DayState): TaskCarryoverResponse {
    return this.carryoverService.preview(date, day);
  }

  carryover(input: TaskCarryoverInput, day: DayState): TaskCarryoverResponse {
    return this.carryoverService.carryover(input, day);
  }

  create(input: TaskCreateInput): Task {
    const task = normalizeCreateInput(input);
    this.assertGoalLink(task.goalId);
    this.assertMainLaneAvailable(task.lane, task.scheduledDate);

    const now = new Date().toISOString();
    return this.repository.create({
      ...task,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    });
  }

  update(id: string, input: TaskUpdateInput): Task {
    const existing = this.getRequiredTask(id);
    this.assertEditable(existing);
    const update = normalizeUpdateInput(input);
    const resultingLane = update.lane ?? existing.lane;
    const resultingDate = update.scheduledDate ?? existing.scheduledDate;
    if (update.goalId !== undefined && update.goalId !== existing.goalId) {
      this.assertGoalLink(update.goalId);
    }
    this.assertMainLaneAvailable(resultingLane, resultingDate, existing.id);
    return this.repository.update(id, update, new Date().toISOString());
  }

  start(id: string): Task {
    const existing = this.getRequiredTask(id);

    if (existing.status === "in_progress") {
      return existing;
    }

    if (existing.status !== "planned") {
      throw new TaskDomainError("TASK_CONFLICT", "只有计划中的任务可以认领开始。", 409);
    }

    return this.repository.start(id, new Date().toISOString());
  }

  pause(id: string): Task {
    const existing = this.getRequiredTask(id);

    if (existing.status !== "in_progress") {
      throw new TaskDomainError("TASK_CONFLICT", "只有专注中的任务可以暂停。", 409);
    }

    const now = new Date();
    return this.repository.pause(id, getFocusedSeconds(existing, now), now.toISOString());
  }

  resume(id: string): Task {
    const existing = this.getRequiredTask(id);

    if (existing.status !== "paused" && existing.status !== "interrupted") {
      throw new TaskDomainError("TASK_CONFLICT", "只有暂停或中断的任务可以继续。", 409);
    }

    return this.repository.resume(id, new Date().toISOString());
  }

  interrupt(id: string, input: TaskInterruptionInput): Task {
    const existing = this.getRequiredTask(id);

    if (existing.status !== "in_progress") {
      throw new TaskDomainError("TASK_CONFLICT", "只有专注中的任务可以记录中断。", 409);
    }

    const reason = input.reason.trim();

    if (!reason) {
      throw new TaskDomainError("TASK_VALIDATION", "请写下这次中断发生了什么。", 422);
    }

    const now = new Date();
    return this.repository.interrupt(id, reason, getFocusedSeconds(existing, now), now.toISOString());
  }

  complete(id: string): Task {
    return this.outcomes.complete(id);
  }

  submitResult(id: string, input: TaskResultSubmissionInput): Task {
    return this.outcomes.submitResult(id, input);
  }

  confirmResult(id: string): Task {
    return this.outcomes.confirmResult(id);
  }

  markIncomplete(id: string, input: TaskIncompleteInput): Task {
    return this.outcomes.markIncomplete(id, input);
  }

  claimReward(id: string): Task {
    return this.outcomes.claimReward(id);
  }

  fulfillPenalty(id: string): Task {
    return this.outcomes.fulfillPenalty(id);
  }

  getProgress(): ProgressSnapshot {
    return this.outcomes.getProgress();
  }

  delete(id: string): void {
    const existing = this.getRequiredTask(id);

    if (existing.status !== "planned") {
      throw new TaskDomainError("TASK_CONFLICT", "已形成结果的任务是事实记录，不能删除。", 409);
    }

    this.repository.delete(id);
  }

  private getRequiredTask(id: string): Task {
    const task = this.repository.findById(id);

    if (!task) {
      throw new TaskDomainError("TASK_NOT_FOUND", "没有找到这条任务。", 404);
    }

    return task;
  }

  private assertEditable(task: Task): void {
    if (task.status !== "planned") {
      throw new TaskDomainError("TASK_CONFLICT", "任务开始后请先暂停或结束，再创建新的安排。", 409);
    }
  }

  private assertGoalLink(goalId: string | null): void {
    if (!goalId) {
      return;
    }

    const goal = this.goalRepository.findGoal(goalId);

    if (!goal) {
      throw new TaskDomainError("TASK_NOT_FOUND", "没有找到要关联的目标。", 404);
    }

    if (goal.status !== "active" || goal.archivedAt) {
      throw new TaskDomainError("TASK_CONFLICT", "只能关联进行中且未归档的目标。", 409);
    }
  }

  private assertMainLaneAvailable(
    lane: Task["lane"],
    scheduledDate: string,
    excludedTaskId?: string,
  ): void {
    if (lane !== "main") {
      return;
    }

    if (this.repository.hasActiveMainForDate(scheduledDate, excludedTaskId)) {
      throw new TaskDomainError("TASK_CONFLICT", "这一天已经有一条主线任务，请先调整原来的主线。", 409);
    }
  }
}
