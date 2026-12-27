import type {
  ProgressSnapshot,
  Task,
  TaskIncompleteInput,
  TaskResultSubmissionInput,
} from "@mainline/contracts";

import {
  canSettleExecution,
  getExperienceForAssessment,
  getFocusedSeconds,
  isOpenTaskStatus,
} from "../domain/task-rules.js";
import { TaskDomainError } from "../errors.js";
import type { TaskRepository } from "../repository.js";

export class TaskOutcomeService {
  constructor(private readonly repository: TaskRepository) {}

  complete(id: string): Task {
    const existing = this.getRequiredTask(id);

    if (existing.kind === "daily") {
      throw new TaskDomainError("TASK_CONFLICT", "日常任务请在今天的日常清单里勾选完成。", 409);
    }

    if (existing.status === "completed") {
      return existing;
    }

    if (existing.completionMode === "result_report") {
      throw new TaskDomainError("TASK_CONFLICT", "这项任务需要先提交成果，再确认完成。", 409);
    }

    if (!canSettleExecution(existing.status)) {
      throw new TaskDomainError("TASK_CONFLICT", "当前状态不能直接完成任务。", 409);
    }

    const now = new Date().toISOString();
    return this.repository.complete(id, now, existing.experienceReward, getFocusedSeconds(existing, new Date(now)));
  }

  submitResult(id: string, input: TaskResultSubmissionInput): Task {
    const existing = this.getRequiredTask(id);

    if (existing.completionMode !== "result_report") {
      throw new TaskDomainError("TASK_CONFLICT", "普通任务不需要提交成果，可直接完成。", 409);
    }

    if (!canSettleExecution(existing.status)) {
      throw new TaskDomainError("TASK_CONFLICT", "当前状态不能提交成果。", 409);
    }

    const summary = input.summary.trim();

    if (!summary) {
      throw new TaskDomainError("TASK_VALIDATION", "请写下本次任务实际产出的结果。", 422);
    }

    const now = new Date();
    return this.repository.submitResult(
      id,
      summary,
      input.selfAssessment,
      now.toISOString(),
      getFocusedSeconds(existing, now),
    );
  }

  confirmResult(id: string): Task {
    const existing = this.getRequiredTask(id);

    if (existing.completionMode !== "result_report" || existing.status !== "pending_resolution") {
      throw new TaskDomainError("TASK_CONFLICT", "只有已提交成果的任务可以确认完成。", 409);
    }

    if (!existing.selfAssessment) {
      throw new TaskDomainError("TASK_CONFLICT", "请先填写成果自评。", 409);
    }

    const now = new Date();
    return this.repository.complete(
      id,
      now.toISOString(),
      getExperienceForAssessment(existing.experienceReward, existing.selfAssessment),
      getFocusedSeconds(existing, now),
    );
  }

  markIncomplete(id: string, input: TaskIncompleteInput): Task {
    const existing = this.getRequiredTask(id);

    if (existing.kind === "daily") {
      throw new TaskDomainError("TASK_CONFLICT", "日常任务会在睡前结算时统一处理。", 409);
    }

    if (!isOpenTaskStatus(existing.status)) {
      throw new TaskDomainError("TASK_CONFLICT", "当前任务不需要再按未完成结算。", 409);
    }

    const now = new Date();
    const reason = input.reason?.trim() || null;
    const penaltyDueAt = existing.penaltyStatus === "armed"
      ? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
      : null;

    return this.repository.markIncomplete(
      id,
      reason,
      penaltyDueAt,
      now.toISOString(),
      getFocusedSeconds(existing, now),
    );
  }

  claimReward(id: string): Task {
    const existing = this.getRequiredTask(id);

    if (existing.rewardStatus !== "available") {
      throw new TaskDomainError("TASK_CONFLICT", "这条奖励现在还不能领取。", 409);
    }

    return this.repository.claimReward(id, new Date().toISOString());
  }

  fulfillPenalty(id: string): Task {
    const existing = this.getRequiredTask(id);

    if (existing.penaltyStatus !== "pending") {
      throw new TaskDomainError("TASK_CONFLICT", "这条惩罚现在不需要兑现。", 409);
    }

    return this.repository.fulfillPenalty(id, new Date().toISOString());
  }

  getProgress(): ProgressSnapshot {
    return this.repository.getProgress();
  }

  private getRequiredTask(id: string): Task {
    const task = this.repository.findById(id);

    if (!task) {
      throw new TaskDomainError("TASK_NOT_FOUND", "没有找到这条任务。", 404);
    }

    return task;
  }
}
