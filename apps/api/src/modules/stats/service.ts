import type { StatsSnapshot, WeeklyReview } from "@mainline/contracts";

import { addDays, localDateTimeIso } from "../daily/time.js";
import { StatsRepository } from "./repository.js";

export class StatsService {
  constructor(private readonly repository: StatsRepository) {}

  getStats(): StatsSnapshot {
    return this.repository.getStats();
  }

  getWeeklyReview(date: string): WeeklyReview {
    const dayOfWeek = new Date(localDateTimeIso(date)).getDay();
    const weekStart = addDays(date, -((dayOfWeek + 6) % 7));
    const weekEnd = addDays(weekStart, 6);
    const mainTasks = this.repository.getWeeklyMainTasks(weekStart, weekEnd);

    return {
      weekStart,
      weekEnd,
      completedMainTasks: mainTasks.filter(({ status, completedDate }) =>
        status === "completed" && completedDate !== null && completedDate >= weekStart && completedDate <= weekEnd,
      ).length,
      mainTasks,
      goalProgress: this.repository.getWeeklyGoalProgress(weekStart, weekEnd),
    };
  }
}
