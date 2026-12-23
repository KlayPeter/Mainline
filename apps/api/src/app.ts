import Fastify, { type FastifyServerOptions } from "fastify";

import { GoalRepository } from "./modules/goals/repository.js";
import { registerGoalRoutes } from "./modules/goals/routes.js";
import { GoalService } from "./modules/goals/service.js";
import { DailyRepository } from "./modules/daily/repository.js";
import { registerDailyRoutes } from "./modules/daily/routes.js";
import { DailyService } from "./modules/daily/service.js";
import { StatsRepository } from "./modules/stats/repository.js";
import { registerStatsRoutes } from "./modules/stats/routes.js";
import { StatsService } from "./modules/stats/service.js";
import { OnboardingRepository } from "./modules/onboarding/repository.js";
import { registerOnboardingRoutes } from "./modules/onboarding/routes.js";
import { OnboardingService } from "./modules/onboarding/service.js";
import { ReminderRepository } from "./modules/reminders/repository.js";
import { registerReminderRoutes } from "./modules/reminders/routes.js";
import { ReminderService } from "./modules/reminders/service.js";
import { ReviewRepository } from "./modules/reviews/repository.js";
import { registerReviewRoutes } from "./modules/reviews/routes.js";
import { ReviewService } from "./modules/reviews/service.js";
import type { AiPlanningProvider } from "./modules/ai-proposals/provider.js";
import { AiProposalRepository } from "./modules/ai-proposals/repository.js";
import { registerAiProposalRoutes } from "./modules/ai-proposals/routes.js";
import { AiProposalService } from "./modules/ai-proposals/service.js";
import { registerSystemRoutes } from "./modules/system/routes.js";
import { TaskEvidenceRepository } from "./modules/tasks/evidence-repository.js";
import { TaskEvidenceService } from "./modules/tasks/evidence-service.js";
import { TaskRepository } from "./modules/tasks/repository.js";
import { registerTaskRoutes } from "./modules/tasks/routes.js";
import { TaskService } from "./modules/tasks/service.js";
import { createDeepSeekPlanner } from "./platform/ai/deepseek-planner.js";
import { LocalBackupService } from "./platform/backup/local-backup-service.js";
import { LocalDatabase } from "./platform/database/local-database.js";
import { LocalEvidenceStore } from "./platform/evidence/local-evidence-store.js";

export interface MainlineAppOptions {
  aiProvider?: AiPlanningProvider;
  databasePath?: string;
  evidenceDirectory?: string;
  fastify?: FastifyServerOptions;
  now?: () => Date;
}

export function createApp(options: MainlineAppOptions = {}) {
  const database = new LocalDatabase(options.databasePath);
  const app = Fastify({ logger: false, ...options.fastify });
  const taskRepository = new TaskRepository(database.getConnection());
  const goalRepository = new GoalRepository(database.getConnection());
  const evidenceStore = new LocalEvidenceStore(options.evidenceDirectory);
  const taskService = new TaskService(taskRepository, goalRepository);
  const taskEvidenceService = new TaskEvidenceService(
    taskRepository,
    new TaskEvidenceRepository(database.getConnection()),
    evidenceStore,
  );
  const goalService = new GoalService(goalRepository);
  const onboardingService = new OnboardingService(new OnboardingRepository(database.getConnection()));
  const reminderService = new ReminderService(new ReminderRepository(database.getConnection()));
  const reviewService = new ReviewService(new ReviewRepository(database.getConnection()), (input) => taskService.create(input));
  const aiProposalService = new AiProposalService(
    new AiProposalRepository(database.getConnection()),
    options.aiProvider ?? createDeepSeekPlanner(),
  );
  const statsRepository = new StatsRepository(database.getConnection());
  const dailyService = new DailyService(
    new DailyRepository(database.getConnection()),
    taskRepository,
    statsRepository,
    options.now,
  );

  const backupService = new LocalBackupService(database.getConnection(), evidenceStore, database.getRecoveryDirectory());
  app.addHook("onClose", () => {
    database.close();
    backupService.close();
  });
  app.register(registerSystemRoutes, { database, backupService });
  app.register(registerTaskRoutes, {
    service: taskService,
    evidenceService: taskEvidenceService,
    getDayState: () => dailyService.getDayState(),
  });
  app.register(registerDailyRoutes, { service: dailyService });
  app.register(registerStatsRoutes, {
    service: new StatsService(statsRepository),
    getLogicalDate: () => dailyService.getDayState().date,
  });
  app.register(registerGoalRoutes, { service: goalService, getDayState: () => dailyService.getDayState() });
  app.register(registerOnboardingRoutes, { service: onboardingService });
  app.register(registerReviewRoutes, { service: reviewService });
  app.register(registerReminderRoutes, { service: reminderService });
  app.register(registerAiProposalRoutes, { service: aiProposalService });

  return app;
}
