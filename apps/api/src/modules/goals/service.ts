import { randomUUID } from "node:crypto";

import type { Chapter, ChapterCreateInput, Goal, GoalCreateInput, GoalEditInput, GoalMapResponse, GoalProgressInput } from "@mainline/contracts";

import { GoalDomainError } from "./errors.js";
import { GoalRepository } from "./repository.js";

function assertDate(value: string): void {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new GoalDomainError("GOAL_VALIDATION", "请填写真实的日期。", 422);
}

function required(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) throw new GoalDomainError("GOAL_VALIDATION", `${label}不能为空。`, 422);
  return normalized;
}

export class GoalService {
  constructor(private readonly repository: GoalRepository) {}

  list(): GoalMapResponse { return this.repository.listMap(); }

  createChapter(input: ChapterCreateInput): Chapter {
    assertDate(input.startedOn);
    if (input.endsOn) assertDate(input.endsOn);
    const now = new Date().toISOString();
    return this.repository.createChapter({ id: randomUUID(), domain: input.domain, title: required(input.title, "章节标题"), description: input.description.trim(), startedOn: input.startedOn, endsOn: input.endsOn ?? null, status: "active", createdAt: now, updatedAt: now });
  }

  createGoal(input: GoalCreateInput): Goal {
    if (!this.repository.findChapter(input.chapterId)) throw new GoalDomainError("CHAPTER_NOT_FOUND", "没有找到目标所属的章节。", 404);
    if (input.targetDate) assertDate(input.targetDate);
    const now = new Date().toISOString();
    return this.repository.createGoal({ id: randomUUID(), chapterId: input.chapterId, title: required(input.title, "目标标题"), definition: input.definition.trim(), metric: required(input.metric, "衡量方式"), targetValue: input.targetValue, currentValue: 0, targetDate: input.targetDate ?? null, status: "active", createdAt: now, updatedAt: now });
  }

  editGoal(id: string, input: GoalEditInput): Goal {
    return this.repository.transaction(() => {
      const goal = this.requireGoal(id);
      if (goal.archivedAt) throw new GoalDomainError("GOAL_CONFLICT", "请先恢复归档的目标，再修改内容。", 409);
      if (!this.repository.findChapter(input.chapterId)) throw new GoalDomainError("CHAPTER_NOT_FOUND", "没有找到目标所属的章节。", 404);
      if (input.targetDate) assertDate(input.targetDate);

      const metric = required(input.metric, "衡量方式");
      if (metric !== goal.metric && goal.metricLocked) {
        throw new GoalDomainError("GOAL_CONFLICT", "已有进度的目标不能修改衡量方式。", 409);
      }

      const status = goal.status === "active" || goal.status === "achieved"
        ? (goal.currentValue >= input.targetValue ? "achieved" : "active")
        : goal.status;
      return this.repository.editGoal(id, {
        ...input,
        title: required(input.title, "目标标题"),
        definition: input.definition.trim(),
        metric,
      }, status, new Date().toISOString());
    });
  }

  setArchived(id: string, archived: boolean): Goal {
    return this.repository.transaction(() => {
      const goal = this.requireGoal(id);
      if (Boolean(goal.archivedAt) === archived) return goal;

      const now = new Date().toISOString();
      return this.repository.setArchived(id, archived ? now : null, now);
    });
  }

  updateProgress(id: string, input: GoalProgressInput, date: string): Goal {
    return this.repository.transaction(() => {
      const goal = this.requireGoal(id);
      if (goal.status !== "active" || goal.archivedAt) {
        throw new GoalDomainError("GOAL_CONFLICT", "只有进行中且未归档的目标可以更新进度。", 409);
      }
      if (goal.currentValue === input.currentValue) return goal;

      return this.repository.updateProgress(goal, input.currentValue, date, new Date().toISOString());
    });
  }

  private requireGoal(id: string): Goal {
    const goal = this.repository.findGoal(id);
    if (!goal) throw new GoalDomainError("GOAL_NOT_FOUND", "没有找到这项目标。", 404);
    return goal;
  }
}
