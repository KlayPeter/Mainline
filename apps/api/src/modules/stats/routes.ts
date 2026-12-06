import { StatsSnapshotSchema } from "@mainline/contracts";
import type { FastifyInstance } from "fastify";

import type { StatsService } from "./service.js";

export async function registerStatsRoutes(
  app: FastifyInstance,
  options: { service: StatsService },
): Promise<void> {
  app.get(
    "/stats",
    { schema: { response: { 200: StatsSnapshotSchema } } },
    async () => options.service.getStats(),
  );
}
