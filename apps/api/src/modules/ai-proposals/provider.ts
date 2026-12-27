import type {
  AiInterruptionContent,
  AiInterruptionRequest,
  AiTaskPlanContent,
  AiTaskPlanRequest,
} from "@mainline/contracts";

export interface AiPlanningContext {
  lifeState?: string;
  timeConstraints?: string;
  interruptionPatterns?: string;
  rewardPreferences?: string;
  capabilityFocus?: string;
  activeGoals: Array<{ title: string; metric: string; progress: string }>;
  recentMemories: Array<{ date: string; progress: string; obstacles: string; nextStep: string }>;
  referencedTask?: {
    title: string;
    details: string;
    lane: string;
    status: string;
    scheduledDate: string;
  };
}

export interface AiPlanningProvider {
  planTask(input: AiTaskPlanRequest, context?: AiPlanningContext): Promise<AiTaskPlanContent>;
  adviseOnInterruption(input: AiInterruptionRequest, context?: AiPlanningContext): Promise<AiInterruptionContent>;
}
