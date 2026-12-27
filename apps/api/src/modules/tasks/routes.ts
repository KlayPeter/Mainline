import type { DayState } from "@mainline/contracts";
import type { FastifyInstance } from "fastify";

import type { TaskEvidenceService } from "./evidence-service.js";
import { registerEvidenceRoutes } from "./routes/evidence-routes.js";
import { registerTaskOutcomeRoutes } from "./routes/outcome-routes.js";
import { registerTaskCoreRoutes } from "./routes/task-routes.js";
import type { TaskService } from "./service.js";

interface TaskRoutesOptions {
  service: TaskService;
  evidenceService: TaskEvidenceService;
  getDayState: () => DayState;
}

export async function registerTaskRoutes(
  app: FastifyInstance,
  options: TaskRoutesOptions,
): Promise<void> {
  await registerEvidenceRoutes(app, { evidenceService: options.evidenceService });
  await registerTaskCoreRoutes(app, { service: options.service, getDayState: options.getDayState });
  await registerTaskOutcomeRoutes(app, { service: options.service });
}
