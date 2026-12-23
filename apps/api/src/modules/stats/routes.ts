import { StatsSnapshotSchema, WeeklyReviewSchema } from "@mainline/contracts";
import type { FastifyInstance } from "fastify";

import type { StatsService } from "./service.js";

export async function registerStatsRoutes(
  app: FastifyInstance,
  options: { service: StatsService; getLogicalDate(): string },
): Promise<void> {
  app.get(
    "/stats",
    { schema: { response: { 200: StatsSnapshotSchema } } },
    async () => options.service.getStats(),
  );

  app.get(
    "/stats/weekly-review",
    { schema: { response: { 200: WeeklyReviewSchema } } },
    async () => options.service.getWeeklyReview(options.getLogicalDate()),
  );
}
