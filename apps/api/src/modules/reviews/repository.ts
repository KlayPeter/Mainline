import type { DatabaseSync } from "node:sqlite";

import type { DailyReview, Task } from "@mainline/contracts";

interface ReviewRow {
  date: string;
  progress: string;
  obstacles: string;
  next_step: string;
  next_step_planned_at: string | null;
  keep_as_memory: number;
  created_at: string;
  updated_at: string;
}

function toReview(row: ReviewRow): DailyReview {
  return {
    date: row.date,
    progress: row.progress,
    obstacles: row.obstacles,
    nextStep: row.next_step,
    nextStepPlannedAt: row.next_step_planned_at,
    keepAsMemory: row.keep_as_memory === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class ReviewRepository {
  constructor(private readonly database: DatabaseSync) {}

  list(limit: number): DailyReview[] {
    return (this.database.prepare("SELECT * FROM daily_reviews ORDER BY date DESC LIMIT ?").all(limit) as unknown as ReviewRow[]).map(toReview);
  }

  find(date: string): DailyReview | undefined {
    const row = this.database.prepare("SELECT * FROM daily_reviews WHERE date = ?").get(date) as ReviewRow | undefined;
    return row ? toReview(row) : undefined;
  }

  save(review: DailyReview): DailyReview {
    this.database.prepare(`
      INSERT INTO daily_reviews (date, progress, obstacles, next_step, keep_as_memory, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(date) DO UPDATE SET progress = excluded.progress, obstacles = excluded.obstacles,
        next_step = excluded.next_step, keep_as_memory = excluded.keep_as_memory, updated_at = excluded.updated_at
    `).run(review.date, review.progress, review.obstacles, review.nextStep, review.keepAsMemory ? 1 : 0, review.createdAt, review.updatedAt);
    return this.find(review.date)!;
  }

  planNextStep(date: string, createTask: () => Task): Task | "already_planned" | "unavailable" {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      const review = this.find(date);
      if (review?.nextStepPlannedAt || !review?.nextStep.trim()) {
        this.database.exec("ROLLBACK");
        return review?.nextStepPlannedAt ? "already_planned" : "unavailable";
      }

      const task = createTask();
      this.database.prepare("UPDATE daily_reviews SET next_step_planned_at = ? WHERE date = ?")
        .run(task.createdAt, date);
      this.database.exec("COMMIT");
      return task;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }
}
