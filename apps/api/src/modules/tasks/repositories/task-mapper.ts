import type {
  Task,
  TaskCompletionMode,
  TaskCreateInput,
  TaskPenaltyKind,
} from "@mainline/contracts";

export interface TaskRow {
  id: string;
  title: string;
  details: string;
  goal_id: string | null;
  lane: Task["lane"];
  form: Task["form"];
  kind: Task["kind"];
  template_id: string | null;
  scheduled_date: string;
  time_block: Task["timeBlock"];
  completion_mode: Task["completionMode"];
  daily_required: number;
  attribute: Task["attribute"];
  attribute_amount: number;
  instant_reward: string;
  experience_reward: number;
  experience_granted: number;
  reward_title: string;
  reward_status: Task["rewardStatus"];
  penalty_kind: Task["penaltyKind"];
  penalty_detail: string;
  penalty_amount: number | null;
  penalty_status: Task["penaltyStatus"];
  penalty_due_at: string | null;
  result_summary: string | null;
  self_assessment: Task["selfAssessment"];
  result_submitted_at: string | null;
  incomplete_reason: string | null;
  started_at: string | null;
  active_started_at: string | null;
  focus_seconds: number;
  interruption_count: number;
  status: Task["status"];
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface NewTask extends Omit<TaskCreateInput, "goalId" | "penaltyAmount"> {
  id: string;
  goalId: string | null;
  completionMode: TaskCompletionMode;
  experienceReward: number;
  rewardTitle: string;
  penaltyKind: TaskPenaltyKind;
  penaltyDetail: string;
  penaltyAmount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface NewDailyTask {
  id: string;
  title: string;
  details: string;
  templateId: string;
  scheduledDate: string;
  timeBlock: Task["timeBlock"];
  required: boolean;
  attribute: Task["attribute"];
  attributeAmount: number;
  instantReward: string;
  experienceReward: number;
  createdAt: string;
  updatedAt: string;
}

export interface DailyCounts {
  total: number;
  completed: number;
  requiredTotal: number;
  requiredCompleted: number;
}

export function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    details: row.details,
    goalId: row.goal_id,
    lane: row.lane,
    form: row.form,
    kind: row.kind,
    templateId: row.template_id,
    scheduledDate: row.scheduled_date,
    timeBlock: row.time_block,
    completionMode: row.completion_mode,
    dailyRequired: row.daily_required === 1,
    attribute: row.attribute,
    attributeAmount: row.attribute_amount,
    instantReward: row.instant_reward,
    experienceReward: row.experience_reward,
    experienceGranted: row.experience_granted,
    rewardTitle: row.reward_title,
    rewardStatus: row.reward_status,
    penaltyKind: row.penalty_kind,
    penaltyDetail: row.penalty_detail,
    penaltyAmount: row.penalty_amount,
    penaltyStatus: row.penalty_status,
    penaltyDueAt: row.penalty_due_at,
    resultSummary: row.result_summary,
    selfAssessment: row.self_assessment,
    resultSubmittedAt: row.result_submitted_at,
    incompleteReason: row.incomplete_reason,
    startedAt: row.started_at,
    activeStartedAt: row.active_started_at,
    focusSeconds: row.focus_seconds,
    interruptionCount: row.interruption_count,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  };
}
