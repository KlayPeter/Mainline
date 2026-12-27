import type { GoalRepository } from "../goals/repository.js";
import type { OnboardingRepository } from "../onboarding/repository.js";
import type { ReviewRepository } from "../reviews/repository.js";
import type { TaskRepository } from "../tasks/repository.js";
import type { AiPlanningContext } from "./provider.js";

const MAX_TEXT = 240;

function trimText(value: string): string | undefined {
  const normalized = value.trim();
  if (!normalized) {
    return undefined;
  }

  return normalized.length > MAX_TEXT ? `${normalized.slice(0, MAX_TEXT)}…` : normalized;
}

export class AiContextBuilder {
  constructor(
    private readonly onboardingRepository: OnboardingRepository,
    private readonly goalRepository: GoalRepository,
    private readonly reviewRepository: ReviewRepository,
    private readonly taskRepository: TaskRepository,
  ) {}

  build(taskId?: string): AiPlanningContext {
    const profile = this.onboardingRepository.get();
    const goalMap = this.goalRepository.listMap();
    const activeGoals = goalMap.chapters
      .filter((chapter) => chapter.status === "active")
      .flatMap((chapter) => chapter.goals)
      .filter((goal) => goal.status === "active" && !goal.archivedAt)
      .slice(0, 6)
      .map((goal) => ({
        title: goal.title,
        metric: goal.metric,
        progress: `${goal.currentValue}/${goal.targetValue}`,
      }));

    const recentMemories = this.reviewRepository
      .list(20)
      .filter((review) => review.keepAsMemory)
      .slice(0, 5)
      .map((review) => ({
        date: review.date,
        progress: trimText(review.progress) ?? "",
        obstacles: trimText(review.obstacles) ?? "",
        nextStep: trimText(review.nextStep) ?? "",
      }));

    const task = taskId ? this.taskRepository.findById(taskId) : undefined;
    const lifeState = [profile.lifeStateTitle.trim(), profile.lifeStateDescription.trim()]
      .filter(Boolean)
      .join("：");

    return {
      ...(lifeState ? { lifeState: trimText(lifeState) } : {}),
      ...(trimText(profile.timeConstraints) ? { timeConstraints: trimText(profile.timeConstraints) } : {}),
      ...(trimText(profile.interruptionPatterns) ? { interruptionPatterns: trimText(profile.interruptionPatterns) } : {}),
      ...(trimText(profile.rewardPreferences) ? { rewardPreferences: trimText(profile.rewardPreferences) } : {}),
      ...(trimText(profile.capabilityFocus) ? { capabilityFocus: trimText(profile.capabilityFocus) } : {}),
      activeGoals,
      recentMemories,
      ...(task
        ? {
            referencedTask: {
              title: task.title,
              details: trimText(task.details) ?? "",
              lane: task.lane,
              status: task.status,
              scheduledDate: task.scheduledDate,
            },
          }
        : {}),
    };
  }
}
