import type {
  Task,
  TaskCreateInput,
  TaskUpdateInput,
} from "@mainline/contracts";

import { TaskDomainError } from "../errors.js";

export const OPEN_TASK_STATUSES = [
  "planned",
  "in_progress",
  "paused",
  "interrupted",
  "pending_resolution",
] as const;

export const OPEN_TASK_STATUSES_SQL = "('planned', 'in_progress', 'paused', 'interrupted', 'pending_resolution')";

export interface NormalizedTaskCreateInput extends Omit<TaskCreateInput, "goalId" | "penaltyAmount"> {
  goalId: string | null;
  completionMode: Task["completionMode"];
  experienceReward: number;
  rewardTitle: string;
  penaltyKind: Task["penaltyKind"];
  penaltyDetail: string;
  penaltyAmount: number | null;
}

export function getLocalDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function assertCalendarDate(value: string): void {
  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new TaskDomainError("TASK_VALIDATION", "请填写真实的任务日期。", 422);
  }
}

export function normalizeTitle(title: string): string {
  const normalized = title.trim();

  if (!normalized) {
    throw new TaskDomainError("TASK_VALIDATION", "任务标题不能只包含空白字符。", 422);
  }

  return normalized;
}

export function normalizeCreateInput(input: TaskCreateInput): NormalizedTaskCreateInput {
  assertCalendarDate(input.scheduledDate);
  const rewardTitle = input.rewardTitle?.trim() ?? "";
  const penaltyKind = input.penaltyKind ?? "none";
  const penaltyDetail = input.penaltyDetail?.trim() ?? "";
  const goalId = input.goalId?.trim() || null;

  if (penaltyKind !== "none" && !penaltyDetail) {
    throw new TaskDomainError("TASK_VALIDATION", "设置惩罚承诺时，请写清楚要如何兑现。", 422);
  }

  if (penaltyKind === "money" && input.penaltyAmount === undefined) {
    throw new TaskDomainError("TASK_VALIDATION", "金钱惩罚请填写金额。", 422);
  }

  return {
    ...input,
    goalId,
    title: normalizeTitle(input.title),
    details: input.details.trim(),
    completionMode: input.completionMode ?? "direct",
    experienceReward: input.experienceReward ?? 10,
    rewardTitle,
    penaltyKind,
    penaltyDetail,
    penaltyAmount: penaltyKind === "money" ? input.penaltyAmount ?? null : null,
  };
}

export function normalizeUpdateInput(input: TaskUpdateInput): TaskUpdateInput {
  if (input.scheduledDate !== undefined) {
    assertCalendarDate(input.scheduledDate);
  }

  return {
    ...input,
    ...(input.title !== undefined ? { title: normalizeTitle(input.title) } : {}),
    ...(input.details !== undefined ? { details: input.details.trim() } : {}),
    ...(input.goalId !== undefined ? { goalId: input.goalId?.trim() || null } : {}),
  };
}

export function getFocusedSeconds(task: Pick<Task, "activeStartedAt" | "focusSeconds">, now: Date): number {
  if (!task.activeStartedAt) {
    return task.focusSeconds;
  }

  const activeStartedAt = new Date(task.activeStartedAt).getTime();

  if (Number.isNaN(activeStartedAt)) {
    return task.focusSeconds;
  }

  return task.focusSeconds + Math.max(0, Math.floor((now.getTime() - activeStartedAt) / 1000));
}

export function getExperienceForAssessment(
  baseExperience: number,
  assessment: NonNullable<Task["selfAssessment"]>,
): number {
  if (assessment === "basic") {
    return Math.max(1, Math.floor(baseExperience * 0.6));
  }

  if (assessment === "excellent") {
    return Math.min(150, Math.round(baseExperience * 1.2));
  }

  return baseExperience;
}

export function canSettleExecution(status: Task["status"]): boolean {
  return ["planned", "in_progress", "paused", "interrupted"].includes(status);
}

export function isOpenTaskStatus(status: Task["status"]): boolean {
  return (OPEN_TASK_STATUSES as readonly string[]).includes(status);
}
