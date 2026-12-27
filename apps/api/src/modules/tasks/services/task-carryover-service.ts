import type { DayState, TaskCarryoverResponse } from "@mainline/contracts";

import { addDays } from "../../daily/time.js";
import { TaskDomainError } from "../errors.js";
import type { TaskRepository } from "../repository.js";

export class TaskCarryoverService {
  constructor(private readonly repository: TaskRepository) {}

  preview(date: string, day: DayState): TaskCarryoverResponse {
    if (date !== day.date || day.closed) {
      throw new TaskDomainError("TASK_CONFLICT", "今天的状态已变化，请回到当天重新查看。", 409);
    }

    const tasks = this.repository.listCarryoverCandidates(addDays(day.date, -1));
    const mainBecomesSide = tasks.some((task) => task.lane === "main")
      && this.repository.hasActiveMainForDate(day.date);

    return { tasks, mainBecomesSide };
  }

  carryover(date: string, day: DayState): TaskCarryoverResponse {
    return this.repository.transaction(() => {
      const { tasks, mainBecomesSide } = this.preview(date, day);
      const updatedAt = new Date().toISOString();
      const moved = tasks.map((task) => this.repository.update(task.id, {
        scheduledDate: date,
        lane: mainBecomesSide && task.lane === "main" ? "side" : task.lane,
      }, updatedAt));

      return { tasks: moved, mainBecomesSide };
    });
  }
}
