import type { DailyReview, DailyReviewInput, ReviewListResponse, Task, TaskCreateInput } from "@mainline/contracts";

import { ReviewRepository } from "./repository.js";

function assertDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error("INVALID_DATE");
}

export class ReviewService {
  constructor(
    private readonly repository: ReviewRepository,
    private readonly createTask: (input: TaskCreateInput) => Task,
  ) {}
  list(date?: string): ReviewListResponse {
    if (!date) {
      return { reviews: this.repository.list(30) };
    }

    const review = this.repository.find(date);
    return { reviews: review ? [review] : [] };
  }
  save(date: string, input: DailyReviewInput): DailyReview {
    assertDate(date);
    const now = new Date().toISOString();
    const current = this.repository.find(date);
    return this.repository.save({ date, progress: input.progress.trim(), obstacles: input.obstacles.trim(), nextStep: input.nextStep.trim(), keepAsMemory: input.keepAsMemory, createdAt: current?.createdAt ?? now, updatedAt: now });
  }

  planNextStep(date: string, input: TaskCreateInput) {
    return this.repository.planNextStep(date, () => this.createTask(input));
  }
}
