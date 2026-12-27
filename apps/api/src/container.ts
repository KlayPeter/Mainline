import { AiContextBuilder } from "./modules/ai-proposals/context-builder.js";
import type { AiPlanningProvider } from "./modules/ai-proposals/provider.js";
import { AiProposalRepository } from "./modules/ai-proposals/repository.js";
import { AiProposalService } from "./modules/ai-proposals/service.js";
import { DailyRepository } from "./modules/daily/repository.js";
import { DailyService } from "./modules/daily/service.js";
import { GoalRepository } from "./modules/goals/repository.js";
import { GoalService } from "./modules/goals/service.js";
import { OnboardingRepository } from "./modules/onboarding/repository.js";
import { OnboardingService } from "./modules/onboarding/service.js";
import { ReminderRepository } from "./modules/reminders/repository.js";
import { ReminderService } from "./modules/reminders/service.js";
import { ReviewRepository } from "./modules/reviews/repository.js";
import { ReviewService } from "./modules/reviews/service.js";
import { ShopRepository } from "./modules/shop/repository.js";
import { ShopService } from "./modules/shop/service.js";
import { StatsRepository } from "./modules/stats/repository.js";
import { StatsService } from "./modules/stats/service.js";
import { TaskEvidenceRepository } from "./modules/tasks/evidence-repository.js";
import { TaskEvidenceService } from "./modules/tasks/evidence-service.js";
import { TaskRepository } from "./modules/tasks/repository.js";
import { TaskService } from "./modules/tasks/service.js";
import { createDeepSeekPlanner } from "./platform/ai/deepseek-planner.js";
import { LocalBackupService } from "./platform/backup/local-backup-service.js";
import { LocalDatabase } from "./platform/database/local-database.js";
import { LocalEvidenceStore } from "./platform/evidence/local-evidence-store.js";

export interface ContainerOptions {
  aiProvider?: AiPlanningProvider;
  databasePath?: string;
  evidenceDirectory?: string;
  now?: () => Date;
}

export interface MainlineContainer {
  database: LocalDatabase;
  backupService: LocalBackupService;
  taskService: TaskService;
  taskEvidenceService: TaskEvidenceService;
  goalService: GoalService;
  onboardingService: OnboardingService;
  reminderService: ReminderService;
  reviewService: ReviewService;
  aiProposalService: AiProposalService;
  dailyService: DailyService;
  statsService: StatsService;
  shopService: ShopService;
  close(): void;
}

export function createContainer(options: ContainerOptions = {}): MainlineContainer {
  const database = new LocalDatabase(options.databasePath);
  const connection = database.getConnection();
  const evidenceStore = new LocalEvidenceStore(options.evidenceDirectory);

  const taskRepository = new TaskRepository(connection);
  const goalRepository = new GoalRepository(connection);
  const statsRepository = new StatsRepository(connection);
  const onboardingRepository = new OnboardingRepository(connection);
  const reviewRepository = new ReviewRepository(connection);

  const taskService = new TaskService(taskRepository, goalRepository);
  const taskEvidenceService = new TaskEvidenceService(
    taskRepository,
    new TaskEvidenceRepository(connection),
    evidenceStore,
  );
  const goalService = new GoalService(goalRepository);
  const onboardingService = new OnboardingService(onboardingRepository);
  const reminderService = new ReminderService(new ReminderRepository(connection));
  const reviewService = new ReviewService(reviewRepository, (input) => taskService.create(input));
  const aiContextBuilder = new AiContextBuilder(
    onboardingRepository,
    goalRepository,
    reviewRepository,
    taskRepository,
  );
  const aiProposalService = new AiProposalService(
    new AiProposalRepository(connection),
    options.aiProvider ?? createDeepSeekPlanner(),
    aiContextBuilder,
    (taskId, input, reason) => taskService.applyInterruptionAdjustment(taskId, input, reason),
  );
  const dailyService = new DailyService(
    new DailyRepository(connection),
    taskRepository,
    statsRepository,
    options.now,
  );
  const statsService = new StatsService(statsRepository);
  const shopService = new ShopService(new ShopRepository(connection), statsRepository, options.now);
  const backupService = new LocalBackupService(connection, evidenceStore, database.getRecoveryDirectory());

  return {
    database,
    backupService,
    taskService,
    taskEvidenceService,
    goalService,
    onboardingService,
    reminderService,
    reviewService,
    aiProposalService,
    dailyService,
    statsService,
    shopService,
    close() {
      database.close();
      backupService.close();
    },
  };
}
