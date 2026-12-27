import type { DayState, TaskCarryoverInput, TaskCarryoverResponse } from "@mainline/contracts";

import { assertCalendarDate } from "../domain/task-rules.js";
import { TaskDomainError } from "../errors.js";
import type { TaskRepository } from "../repository.js";

export class TaskCarryoverService {
  constructor(private readonly repository: TaskRepository) {}

  preview(date: string, day: DayState): TaskCarryoverResponse {
    if (date !== day.date || day.closed) {
      throw new TaskDomainError("TASK_CONFLICT", "今天的状态已变化，请回到当天重新查看。", 409);
    }

    const tasks = this.repository.listCarryoverCandidates(day.date);
    const mainCount = tasks.filter((task) => task.lane === "main").length;
    const mainBecomesSide = (mainCount > 0 && this.repository.hasActiveMainForDate(day.date))
      || mainCount > 1;

    return { tasks, mainBecomesSide };
  }

  carryover(input: TaskCarryoverInput, day: DayState): TaskCarryoverResponse {
    const targetDate = input.targetDate ?? input.date;
    assertCalendarDate(targetDate);

    if (targetDate < day.date) {
      throw new TaskDomainError("TASK_VALIDATION", "改期目标日期不能早于今天。", 422);
    }

    return this.repository.transaction(() => {
      const { tasks: allCandidates } = this.preview(input.date, day);
      const selectedIds = input.taskIds ? new Set(input.taskIds) : null;
      const selected = selectedIds
        ? allCandidates.filter((task) => selectedIds.has(task.id))
        : allCandidates;

      let targetHasMain = this.repository.hasActiveMainForDate(targetDate);
      let mainBecomesSide = false;
      const updatedAt = new Date().toISOString();

      const moved = selected.map((task) => {
        let nextLane = task.lane;
        if (task.lane === "main") {
          if (targetHasMain) {
            nextLane = "side";
            mainBecomesSide = true;
          } else {
            targetHasMain = true;
          }
        }

        return this.repository.update(
          task.id,
          { scheduledDate: targetDate, lane: nextLane },
          updatedAt,
        );
      });

      return { tasks: moved, mainBecomesSide };
    });
  }
}
