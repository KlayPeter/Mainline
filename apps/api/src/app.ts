import Fastify, { type FastifyServerOptions } from "fastify";

import { createContainer, type ContainerOptions } from "./container.js";
import { registerAiProposalRoutes } from "./modules/ai-proposals/routes.js";
import { registerDailyRoutes } from "./modules/daily/routes.js";
import { registerGoalRoutes } from "./modules/goals/routes.js";
import { registerOnboardingRoutes } from "./modules/onboarding/routes.js";
import { registerReminderRoutes } from "./modules/reminders/routes.js";
import { registerReviewRoutes } from "./modules/reviews/routes.js";
import { registerShopRoutes } from "./modules/shop/routes.js";
import { registerStatsRoutes } from "./modules/stats/routes.js";
import { registerSystemRoutes } from "./modules/system/routes.js";
import { registerTaskRoutes } from "./modules/tasks/routes.js";

export interface MainlineAppOptions extends ContainerOptions {
  fastify?: FastifyServerOptions;
}

export function createApp(options: MainlineAppOptions = {}) {
  const container = createContainer(options);
  const app = Fastify({ logger: false, ...options.fastify });
  const getDayState = () => container.dailyService.getDayState();

  app.addHook("onClose", () => {
    container.close();
  });

  app.register(registerSystemRoutes, {
    database: container.database,
    backupService: container.backupService,
  });
  app.register(registerTaskRoutes, {
    service: container.taskService,
    evidenceService: container.taskEvidenceService,
    getDayState,
  });
  app.register(registerDailyRoutes, { service: container.dailyService });
  app.register(registerStatsRoutes, {
    service: container.statsService,
    getLogicalDate: () => getDayState().date,
  });
  app.register(registerShopRoutes, { service: container.shopService });
  app.register(registerGoalRoutes, { service: container.goalService, getDayState });
  app.register(registerOnboardingRoutes, { service: container.onboardingService });
  app.register(registerReviewRoutes, { service: container.reviewService });
  app.register(registerReminderRoutes, { service: container.reminderService });
  app.register(registerAiProposalRoutes, { service: container.aiProposalService });

  return app;
}
