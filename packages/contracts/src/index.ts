import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

/**
 * The smallest shared API contract. New HTTP payloads must be added here first
 * so that the browser and local server agree on the shape of factual data.
 */
export const HealthResponseSchema = Type.Object(
  {
    status: Type.Literal("ok"),
    service: Type.Literal("mainline-api"),
  },
  { additionalProperties: false },
);

export type HealthResponse = Static<typeof HealthResponseSchema>;

export const LocalStorageStatusSchema = Type.Object(
  {
    status: Type.Literal("ready"),
    driver: Type.Literal("sqlite"),
    migrationCount: Type.Integer({ minimum: 1 }),
  },
  { additionalProperties: false },
);

export type LocalStorageStatus = Static<typeof LocalStorageStatusSchema>;

export const TaskLaneSchema = Type.Union([
  Type.Literal("main"),
  Type.Literal("side"),
  Type.Literal("growth"),
  Type.Literal("routine"),
]);

export const TaskKindSchema = Type.Union([
  Type.Literal("main"),
  Type.Literal("side"),
  Type.Literal("daily"),
]);

export const DailyAttributeSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("mood"),
  Type.Literal("health"),
  Type.Literal("technique_knowledge"),
  Type.Literal("technique_sport"),
  Type.Literal("technique_other"),
  Type.Literal("knowledge"),
]);

export const TaskFormSchema = Type.Union([
  Type.Literal("one_off"),
  Type.Literal("routine"),
  Type.Literal("challenge"),
  Type.Literal("event"),
]);

export const TaskTimeBlockSchema = Type.Union([
  Type.Literal("anytime"),
  Type.Literal("morning"),
  Type.Literal("afternoon"),
  Type.Literal("evening"),
]);

export const TaskStatusSchema = Type.Union([
  Type.Literal("planned"),
  Type.Literal("in_progress"),
  Type.Literal("paused"),
  Type.Literal("interrupted"),
  Type.Literal("completed"),
  Type.Literal("incomplete"),
  Type.Literal("pending_resolution"),
  Type.Literal("abandoned"),
  Type.Literal("closed"),
]);

export const LifeDomainSchema = Type.Union([
  Type.Literal("career"),
  Type.Literal("learning"),
  Type.Literal("creation"),
  Type.Literal("health"),
  Type.Literal("life"),
]);

export const ChapterStatusSchema = Type.Union([
  Type.Literal("active"),
  Type.Literal("completed"),
  Type.Literal("archived"),
]);

export const GoalStatusSchema = Type.Union([
  Type.Literal("active"),
  Type.Literal("achieved"),
  Type.Literal("paused"),
  Type.Literal("abandoned"),
]);

export const TaskCompletionModeSchema = Type.Union([
  Type.Literal("direct"),
  Type.Literal("result_report"),
]);

export const TaskRewardStatusSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("locked"),
  Type.Literal("available"),
  Type.Literal("claimed"),
  Type.Literal("forfeited"),
]);

export const TaskPenaltyKindSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("money"),
  Type.Literal("physical"),
  Type.Literal("custom"),
]);

export const TaskPenaltyStatusSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("armed"),
  Type.Literal("pending"),
  Type.Literal("fulfilled"),
  Type.Literal("waived"),
]);

export const TaskSelfAssessmentSchema = Type.Union([
  Type.Literal("basic"),
  Type.Literal("solid"),
  Type.Literal("excellent"),
]);

const DateOnlySchema = Type.String({ pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" });
const TaskTitleSchema = Type.String({ minLength: 1, maxLength: 120 });
const TaskDetailsSchema = Type.String({ maxLength: 1000 });
const TaskRewardTitleSchema = Type.String({ maxLength: 120 });
const TaskPenaltyDetailSchema = Type.String({ maxLength: 300 });
const TaskIncompleteReasonSchema = Type.String({ maxLength: 300 });
const TaskResultSummarySchema = Type.String({ minLength: 1, maxLength: 1000 });
const TaskGoalIdSchema = Type.String({ minLength: 1, maxLength: 64 });
const TaskExperienceSchema = Type.Integer({ minimum: 1, maximum: 100 });
const GrantedExperienceSchema = Type.Integer({ minimum: 0, maximum: 150 });
const PenaltyAmountSchema = Type.Integer({ minimum: 1, maximum: 100_000 });
const ChapterTitleSchema = Type.String({ minLength: 1, maxLength: 120 });
const ChapterDescriptionSchema = Type.String({ maxLength: 1000 });
const GoalTitleSchema = Type.String({ minLength: 1, maxLength: 120 });
const GoalDefinitionSchema = Type.String({ maxLength: 1000 });
const GoalMetricSchema = Type.String({ maxLength: 120 });
const ReviewTextSchema = Type.String({ maxLength: 1500 });
const EvidenceFilenameSchema = Type.String({ minLength: 1, maxLength: 180 });
const EvidenceDataSchema = Type.String({ minLength: 4, maxLength: 7_000_000 });
const ReminderTimeSchema = Type.String({ pattern: "^[0-2][0-9]:[0-5][0-9]$" });
const TaskInterruptionReasonSchema = Type.String({ minLength: 1, maxLength: 300 });
const LifeStateTitleSchema = Type.String({ maxLength: 80 });
const LifeStateDescriptionSchema = Type.String({ maxLength: 600 });
const OnboardingNotesSchema = Type.String({ maxLength: 1_000 });

export const TaskEvidenceKindSchema = Type.Literal("penalty");
export const TaskEvidenceMimeTypeSchema = Type.Union([
  Type.Literal("image/jpeg"),
  Type.Literal("image/png"),
  Type.Literal("image/webp"),
]);

export const TaskSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    title: TaskTitleSchema,
    details: TaskDetailsSchema,
    goalId: Type.Union([TaskGoalIdSchema, Type.Null()]),
    lane: TaskLaneSchema,
    form: TaskFormSchema,
    kind: TaskKindSchema,
    templateId: Type.Union([Type.String({ minLength: 1, maxLength: 64 }), Type.Null()]),
    scheduledDate: DateOnlySchema,
    timeBlock: TaskTimeBlockSchema,
    completionMode: TaskCompletionModeSchema,
    dailyRequired: Type.Boolean(),
    attribute: DailyAttributeSchema,
    attributeAmount: Type.Integer({ minimum: 0, maximum: 20 }),
    instantReward: Type.String({ maxLength: 120 }),
    experienceReward: TaskExperienceSchema,
    experienceGranted: GrantedExperienceSchema,
    rewardTitle: TaskRewardTitleSchema,
    rewardStatus: TaskRewardStatusSchema,
    penaltyKind: TaskPenaltyKindSchema,
    penaltyDetail: TaskPenaltyDetailSchema,
    penaltyAmount: Type.Union([PenaltyAmountSchema, Type.Null()]),
    penaltyStatus: TaskPenaltyStatusSchema,
    penaltyDueAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    resultSummary: Type.Union([TaskResultSummarySchema, Type.Null()]),
    selfAssessment: Type.Union([TaskSelfAssessmentSchema, Type.Null()]),
    resultSubmittedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    incompleteReason: Type.Union([TaskIncompleteReasonSchema, Type.Null()]),
    startedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    activeStartedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    focusSeconds: Type.Integer({ minimum: 0 }),
    interruptionCount: Type.Integer({ minimum: 0 }),
    status: TaskStatusSchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
    completedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  },
  { additionalProperties: false },
);

export const TaskCreateInputSchema = Type.Object(
  {
    title: TaskTitleSchema,
    details: TaskDetailsSchema,
    lane: TaskLaneSchema,
    form: TaskFormSchema,
    scheduledDate: DateOnlySchema,
    timeBlock: TaskTimeBlockSchema,
    goalId: Type.Optional(TaskGoalIdSchema),
    completionMode: Type.Optional(TaskCompletionModeSchema),
    experienceReward: Type.Optional(TaskExperienceSchema),
    rewardTitle: Type.Optional(TaskRewardTitleSchema),
    penaltyKind: Type.Optional(TaskPenaltyKindSchema),
    penaltyDetail: Type.Optional(TaskPenaltyDetailSchema),
    penaltyAmount: Type.Optional(PenaltyAmountSchema),
  },
  { additionalProperties: false },
);

export const TaskUpdateInputSchema = Type.Object(
  {
    title: Type.Optional(TaskTitleSchema),
    details: Type.Optional(TaskDetailsSchema),
    lane: Type.Optional(TaskLaneSchema),
    form: Type.Optional(TaskFormSchema),
    scheduledDate: Type.Optional(DateOnlySchema),
    timeBlock: Type.Optional(TaskTimeBlockSchema),
    goalId: Type.Optional(Type.Union([TaskGoalIdSchema, Type.Null()])),
  },
  { additionalProperties: false, minProperties: 1 },
);

export const TaskIdParamsSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
  },
  { additionalProperties: false },
);

export const TaskDateQuerySchema = Type.Object(
  {
    date: Type.Optional(DateOnlySchema),
  },
  { additionalProperties: false },
);

export const TaskListResponseSchema = Type.Object(
  {
    tasks: Type.Array(TaskSchema),
  },
  { additionalProperties: false },
);

export const TaskCarryoverResponseSchema = Type.Object(
  {
    tasks: Type.Array(TaskSchema),
    mainBecomesSide: Type.Boolean(),
  },
  { additionalProperties: false },
);

export const ChapterSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    domain: LifeDomainSchema,
    title: ChapterTitleSchema,
    description: ChapterDescriptionSchema,
    startedOn: DateOnlySchema,
    endsOn: Type.Union([DateOnlySchema, Type.Null()]),
    status: ChapterStatusSchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const GoalSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    chapterId: Type.String({ minLength: 1 }),
    title: GoalTitleSchema,
    definition: GoalDefinitionSchema,
    metric: GoalMetricSchema,
    targetValue: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
    currentValue: Type.Integer({ minimum: 0, maximum: 1_000_000 }),
    linkedTaskCount: Type.Integer({ minimum: 0 }),
    metricLocked: Type.Boolean(),
    targetDate: Type.Union([DateOnlySchema, Type.Null()]),
    status: GoalStatusSchema,
    archivedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const ChapterWithGoalsSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    domain: LifeDomainSchema,
    title: ChapterTitleSchema,
    description: ChapterDescriptionSchema,
    startedOn: DateOnlySchema,
    endsOn: Type.Union([DateOnlySchema, Type.Null()]),
    status: ChapterStatusSchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
    goals: Type.Array(GoalSchema),
  },
  { additionalProperties: false },
);

export const GoalMapResponseSchema = Type.Object(
  { chapters: Type.Array(ChapterWithGoalsSchema) },
  { additionalProperties: false },
);

export const ChapterCreateInputSchema = Type.Object(
  {
    domain: LifeDomainSchema,
    title: ChapterTitleSchema,
    description: ChapterDescriptionSchema,
    startedOn: DateOnlySchema,
    endsOn: Type.Optional(DateOnlySchema),
  },
  { additionalProperties: false },
);

export const GoalCreateInputSchema = Type.Object(
  {
    chapterId: Type.String({ minLength: 1, maxLength: 64 }),
    title: GoalTitleSchema,
    definition: GoalDefinitionSchema,
    metric: GoalMetricSchema,
    targetValue: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
    targetDate: Type.Optional(DateOnlySchema),
  },
  { additionalProperties: false },
);

export const GoalProgressInputSchema = Type.Object(
  {
    currentValue: Type.Integer({ minimum: 0, maximum: 1_000_000 }),
  },
  { additionalProperties: false },
);

export const GoalEditInputSchema = Type.Object(
  {
    ...GoalCreateInputSchema.properties,
    targetDate: Type.Union([DateOnlySchema, Type.Null()]),
  },
  { additionalProperties: false },
);

export const GoalArchiveInputSchema = Type.Object(
  { archived: Type.Boolean() },
  { additionalProperties: false },
);

export const DailyReviewSchema = Type.Object(
  {
    date: DateOnlySchema,
    progress: ReviewTextSchema,
    obstacles: ReviewTextSchema,
    nextStep: ReviewTextSchema,
    nextStepPlannedAt: Type.Optional(Type.Union([Type.String({ minLength: 1 }), Type.Null()])),
    keepAsMemory: Type.Boolean(),
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const DailyReviewInputSchema = Type.Object(
  {
    progress: ReviewTextSchema,
    obstacles: ReviewTextSchema,
    nextStep: ReviewTextSchema,
    keepAsMemory: Type.Boolean(),
  },
  { additionalProperties: false },
);

export const ReviewListResponseSchema = Type.Object(
  { reviews: Type.Array(DailyReviewSchema) },
  { additionalProperties: false },
);

export const TaskResultSubmissionInputSchema = Type.Object(
  {
    summary: TaskResultSummarySchema,
    selfAssessment: TaskSelfAssessmentSchema,
  },
  { additionalProperties: false },
);

export const TaskIncompleteInputSchema = Type.Object(
  {
    reason: Type.Optional(TaskIncompleteReasonSchema),
  },
  { additionalProperties: false },
);

export const TaskInterruptionInputSchema = Type.Object(
  {
    reason: TaskInterruptionReasonSchema,
  },
  { additionalProperties: false },
);

export const TaskEvidenceSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
    taskId: Type.String({ minLength: 1, maxLength: 64 }),
    taskTitle: TaskTitleSchema,
    kind: TaskEvidenceKindSchema,
    originalFilename: EvidenceFilenameSchema,
    mimeType: TaskEvidenceMimeTypeSchema,
    byteSize: Type.Integer({ minimum: 1, maximum: 5 * 1024 * 1024 }),
    fileUrl: Type.String({ minLength: 1, maxLength: 180 }),
    createdAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const TaskEvidenceCreateInputSchema = Type.Object(
  {
    taskId: Type.String({ minLength: 1, maxLength: 64 }),
    filename: EvidenceFilenameSchema,
    mimeType: TaskEvidenceMimeTypeSchema,
    dataBase64: EvidenceDataSchema,
  },
  { additionalProperties: false },
);

export const TaskEvidenceListResponseSchema = Type.Object(
  { evidence: Type.Array(TaskEvidenceSchema) },
  { additionalProperties: false },
);

export const BackupMaxUploadBytes = 32 * 1024 * 1024;

const BackupRowSchema = Type.Record(Type.String(), Type.Unknown());
const BackupRowsSchema = Type.Array(BackupRowSchema);
const BackupCountSchema = Type.Integer({ minimum: 0 });

export const BackupDocumentSchema = Type.Object({
  format: Type.Literal("mainline-local-backup"),
  version: Type.Literal(1),
  exportedAt: Type.String({ minLength: 1, maxLength: 32 }),
  data: Type.Object({
    tasks: BackupRowsSchema,
    taskExecutionEvents: Type.Optional(BackupRowsSchema),
    dailyTaskTemplates: Type.Optional(BackupRowsSchema),
    days: Type.Optional(BackupRowsSchema),
    statLedger: Type.Optional(BackupRowsSchema),
    chapters: BackupRowsSchema,
    goals: BackupRowsSchema,
    goalProgressEvents: Type.Optional(BackupRowsSchema),
    dailyReviews: BackupRowsSchema,
    dailyReminder: Type.Optional(BackupRowSchema),
    onboardingProfile: Type.Optional(BackupRowSchema),
    aiProposals: BackupRowsSchema,
    evidence: Type.Array(Type.Object({
      id: Type.String({ minLength: 1, maxLength: 64 }),
      taskId: Type.String({ minLength: 1, maxLength: 64 }),
      kind: TaskEvidenceKindSchema,
      originalFilename: EvidenceFilenameSchema,
      mimeType: TaskEvidenceMimeTypeSchema,
      byteSize: Type.Integer({ minimum: 1, maximum: 5 * 1024 * 1024 }),
      createdAt: Type.String({ minLength: 1, maxLength: 32 }),
      dataBase64: Type.Union([EvidenceDataSchema, Type.Null()]),
    })),
  }),
});

export const BackupPreviewSchema = Type.Object({
  exportedAt: Type.String(),
  tasks: BackupCountSchema,
  chapters: BackupCountSchema,
  goals: BackupCountSchema,
  dailyReviews: BackupCountSchema,
  evidence: BackupCountSchema,
  missingEvidence: BackupCountSchema,
});

export const BackupRecoveryFilenamePattern = "^mainline-before-restore-[0-9TZ-]+-[a-f0-9-]{36}\\.json$";

export const BackupRestoreResultSchema = Type.Object({
  restoredAt: Type.String(),
  safetyBackupFilename: Type.String({ pattern: BackupRecoveryFilenamePattern }),
});

export const BackupRecoveryParamsSchema = Type.Object({
  filename: Type.String({ maxLength: 100 }),
});

export type BackupDocument = Static<typeof BackupDocumentSchema>;
export type BackupPreview = Static<typeof BackupPreviewSchema>;
export type BackupRestoreResult = Static<typeof BackupRestoreResultSchema>;

export function isBackupPreview(value: unknown): value is BackupPreview {
  return Value.Check(BackupPreviewSchema, value);
}

export function isBackupRestoreResult(value: unknown): value is BackupRestoreResult {
  return Value.Check(BackupRestoreResultSchema, value);
}

export const DailyReminderSchema = Type.Object(
  {
    enabled: Type.Boolean(),
    time: ReminderTimeSchema,
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const DailyReminderUpdateInputSchema = Type.Object(
  {
    enabled: Type.Boolean(),
    time: ReminderTimeSchema,
  },
  { additionalProperties: false },
);

export const AvatarOutfitSchema = Type.Union([Type.Literal("black"), Type.Literal("orange")]);

export const AvatarOutfitUpdateInputSchema = Type.Object(
  { outfit: AvatarOutfitSchema },
  { additionalProperties: false },
);

export const OnboardingProfileSchema = Type.Object(
  {
    completed: Type.Boolean(),
    lifeStateTitle: LifeStateTitleSchema,
    lifeStateDescription: LifeStateDescriptionSchema,
    lifeStateStartedOn: Type.Union([DateOnlySchema, Type.Null()]),
    lifeStateEndsOn: Type.Union([DateOnlySchema, Type.Null()]),
    currentContext: OnboardingNotesSchema,
    timeConstraints: OnboardingNotesSchema,
    interruptionPatterns: OnboardingNotesSchema,
    rewardPreferences: OnboardingNotesSchema,
    penaltyPreferences: OnboardingNotesSchema,
    capabilityFocus: OnboardingNotesSchema,
    avatarOutfit: AvatarOutfitSchema,
    completedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const OnboardingProfileUpdateInputSchema = Type.Object(
  {
    lifeStateTitle: LifeStateTitleSchema,
    lifeStateDescription: LifeStateDescriptionSchema,
    lifeStateStartedOn: Type.Optional(DateOnlySchema),
    lifeStateEndsOn: Type.Optional(DateOnlySchema),
    currentContext: OnboardingNotesSchema,
    timeConstraints: OnboardingNotesSchema,
    interruptionPatterns: OnboardingNotesSchema,
    rewardPreferences: OnboardingNotesSchema,
    penaltyPreferences: OnboardingNotesSchema,
    capabilityFocus: OnboardingNotesSchema,
  },
  { additionalProperties: false },
);

export const ProgressRewardSchema = Type.Object(
  {
    taskId: Type.String({ minLength: 1 }),
    taskTitle: TaskTitleSchema,
    rewardTitle: TaskRewardTitleSchema,
  },
  { additionalProperties: false },
);

export const ProgressPenaltySchema = Type.Object(
  {
    taskId: Type.String({ minLength: 1 }),
    taskTitle: TaskTitleSchema,
    kind: TaskPenaltyKindSchema,
    detail: TaskPenaltyDetailSchema,
    amount: Type.Union([PenaltyAmountSchema, Type.Null()]),
    dueAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const ProgressSnapshotSchema = Type.Object(
  {
    experience: Type.Integer({ minimum: 0 }),
    availableRewards: Type.Array(ProgressRewardSchema),
    pendingPenalties: Type.Array(ProgressPenaltySchema),
  },
  { additionalProperties: false },
);

export const ClockTimeSchema = Type.String({ pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" });

export const DailyTaskTemplateSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
    title: TaskTitleSchema,
    details: Type.String({ maxLength: 1000 }),
    windowStart: Type.Union([ClockTimeSchema, Type.Null()]),
    windowEnd: Type.Union([ClockTimeSchema, Type.Null()]),
    targetMinutes: Type.Union([Type.Integer({ minimum: 1, maximum: 600 }), Type.Null()]),
    required: Type.Boolean(),
    attribute: DailyAttributeSchema,
    attributeAmount: Type.Integer({ minimum: 0, maximum: 20 }),
    instantReward: Type.String({ maxLength: 120 }),
    active: Type.Boolean(),
    startsOn: DateOnlySchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const DailyTaskTemplateCreateInputSchema = Type.Object(
  {
    title: TaskTitleSchema,
    details: Type.Optional(Type.String({ maxLength: 1000 })),
    windowStart: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    windowEnd: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    targetMinutes: Type.Optional(Type.Union([Type.Integer({ minimum: 1, maximum: 600 }), Type.Null()])),
    required: Type.Optional(Type.Boolean()),
    attribute: Type.Optional(DailyAttributeSchema),
    attributeAmount: Type.Optional(Type.Integer({ minimum: 0, maximum: 20 })),
    instantReward: Type.Optional(Type.String({ maxLength: 120 })),
  },
  { additionalProperties: false },
);

export const DailyTaskTemplateUpdateInputSchema = Type.Object(
  {
    title: Type.Optional(TaskTitleSchema),
    details: Type.Optional(Type.String({ maxLength: 1000 })),
    windowStart: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    windowEnd: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    targetMinutes: Type.Optional(Type.Union([Type.Integer({ minimum: 1, maximum: 600 }), Type.Null()])),
    required: Type.Optional(Type.Boolean()),
    attribute: Type.Optional(DailyAttributeSchema),
    attributeAmount: Type.Optional(Type.Integer({ minimum: 0, maximum: 20 })),
    instantReward: Type.Optional(Type.String({ maxLength: 120 })),
    active: Type.Optional(Type.Boolean()),
  },
  { additionalProperties: false, minProperties: 1 },
);

export const DailyTaskTemplateListResponseSchema = Type.Object(
  { templates: Type.Array(DailyTaskTemplateSchema) },
  { additionalProperties: false },
);

export const DayModeSchema = Type.Union([
  Type.Literal("sleep"),
  Type.Literal("auto"),
  Type.Literal("leave"),
  Type.Literal("sick_leave"),
]);

export const DayStateSchema = Type.Object(
  {
    date: DateOnlySchema,
    closed: Type.Boolean(),
    closeDueAt: Type.String({ minLength: 1 }),
    refreshAt: Type.Optional(Type.String({ minLength: 1 })),
    extensionCount: Type.Integer({ minimum: 0 }),
    mode: Type.Union([DayModeSchema, Type.Null()]),
    leaveReason: Type.Union([Type.String({ maxLength: 200 }), Type.Null()]),
    requiredTotal: Type.Integer({ minimum: 0 }),
    requiredCompleted: Type.Integer({ minimum: 0 }),
    dailyTotal: Type.Integer({ minimum: 0 }),
    dailyCompleted: Type.Integer({ minimum: 0 }),
    canUndo: Type.Boolean(),
    mood: Type.Integer({ minimum: 0, maximum: 100 }),
    leaveDaysUsed: Type.Integer({ minimum: 0 }),
    leaveDaysLimit: Type.Integer({ minimum: 1 }),
  },
  { additionalProperties: false },
);

export const DayCloseInputSchema = Type.Object(
  {
    mode: Type.Union([Type.Literal("sleep"), Type.Literal("leave"), Type.Literal("sick_leave")]),
    reason: Type.Optional(Type.String({ maxLength: 200 })),
  },
  { additionalProperties: false },
);

export const DayDateParamsSchema = Type.Object(
  { date: DateOnlySchema },
  { additionalProperties: false },
);

export const TechniqueStatsSchema = Type.Object(
  {
    total: Type.Integer({ minimum: 0 }),
    knowledge: Type.Integer({ minimum: 0 }),
    sport: Type.Integer({ minimum: 0 }),
    other: Type.Integer({ minimum: 0 }),
  },
  { additionalProperties: false },
);

export const StatsSnapshotSchema = Type.Object(
  {
    mood: Type.Integer({ minimum: 0, maximum: 100 }),
    health: Type.Integer({ minimum: 0 }),
    technique: TechniqueStatsSchema,
    knowledge: Type.Integer({ minimum: 0 }),
    experience: Type.Integer({ minimum: 0 }),
    points: Type.Integer({ minimum: 0 }),
  },
  { additionalProperties: false },
);

export const WeeklyReviewSchema = Type.Object(
  {
    weekStart: DateOnlySchema,
    weekEnd: DateOnlySchema,
    completedMainTasks: Type.Integer({ minimum: 0 }),
    mainTasks: Type.Array(Type.Object({
      id: TaskSchema.properties.id,
      title: TaskTitleSchema,
      scheduledDate: DateOnlySchema,
      status: TaskStatusSchema,
      completedAt: TaskSchema.properties.completedAt,
      completedDate: Type.Union([DateOnlySchema, Type.Null()]),
    }, { additionalProperties: false })),
    goalProgress: Type.Array(Type.Object({
      goalId: GoalSchema.properties.id,
      title: GoalSchema.properties.title,
      metric: GoalSchema.properties.metric,
      startValue: GoalProgressInputSchema.properties.currentValue,
      endValue: GoalProgressInputSchema.properties.currentValue,
      delta: Type.Integer({ minimum: -1_000_000, maximum: 1_000_000 }),
    }, { additionalProperties: false })),
  },
  { additionalProperties: false },
);

export const ApiProblemSchema = Type.Object(
  {
    code: Type.String({ minLength: 1 }),
    message: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const NoContentSchema = Type.Null();

export const AiProposalStatusSchema = Type.Union([
  Type.Literal("pending"),
  Type.Literal("accepted"),
  Type.Literal("dismissed"),
]);

export const AiTaskPlanRequestSchema = Type.Object(
  {
    title: TaskTitleSchema,
    details: TaskDetailsSchema,
    scheduledDate: DateOnlySchema,
  },
  { additionalProperties: false },
);

export const AiInterruptionRequestSchema = Type.Object(
  {
    message: Type.String({ minLength: 1, maxLength: 1000 }),
    taskId: Type.Optional(Type.String({ minLength: 1, maxLength: 64 })),
  },
  { additionalProperties: false },
);

export const AiTaskPlanContentSchema = Type.Object(
  {
    analysis: Type.String({ minLength: 1, maxLength: 600 }),
    suggestedLane: TaskLaneSchema,
    suggestedForm: TaskFormSchema,
    suggestedTimeBlock: TaskTimeBlockSchema,
    suggestedSteps: Type.Array(
      Type.Object(
        {
          title: Type.String({ minLength: 1, maxLength: 120 }),
          details: Type.String({ maxLength: 600 }),
        },
        { additionalProperties: false },
      ),
      { maxItems: 5 },
    ),
  },
  { additionalProperties: false },
);

export const AiInterruptionContentSchema = Type.Object(
  {
    summary: Type.String({ minLength: 1, maxLength: 400 }),
    suggestedAction: Type.Union([
      Type.Literal("keep"),
      Type.Literal("reduce"),
      Type.Literal("reschedule"),
      Type.Literal("pause"),
    ]),
    suggestedAdjustment: Type.String({ minLength: 1, maxLength: 600 }),
  },
  { additionalProperties: false },
);

export const AiTaskPlanProposalSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    kind: Type.Literal("task_plan"),
    status: AiProposalStatusSchema,
    request: AiTaskPlanRequestSchema,
    content: AiTaskPlanContentSchema,
    createdAt: Type.String({ minLength: 1 }),
    resolvedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  },
  { additionalProperties: false },
);

export const AiInterruptionProposalSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    kind: Type.Literal("interruption"),
    status: AiProposalStatusSchema,
    request: AiInterruptionRequestSchema,
    content: AiInterruptionContentSchema,
    createdAt: Type.String({ minLength: 1 }),
    resolvedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  },
  { additionalProperties: false },
);

export const AiProposalSchema = Type.Union([AiTaskPlanProposalSchema, AiInterruptionProposalSchema]);

export const AiProposalListResponseSchema = Type.Object(
  {
    proposals: Type.Array(AiProposalSchema),
  },
  { additionalProperties: false },
);

export const AiProposalIdParamsSchema = TaskIdParamsSchema;

export type Task = Static<typeof TaskSchema>;
export type TaskLane = Static<typeof TaskLaneSchema>;
export type TaskForm = Static<typeof TaskFormSchema>;
export type TaskTimeBlock = Static<typeof TaskTimeBlockSchema>;
export type TaskStatus = Static<typeof TaskStatusSchema>;
export type LifeDomain = Static<typeof LifeDomainSchema>;
export type ChapterStatus = Static<typeof ChapterStatusSchema>;
export type GoalStatus = Static<typeof GoalStatusSchema>;
export type TaskCompletionMode = Static<typeof TaskCompletionModeSchema>;
export type TaskRewardStatus = Static<typeof TaskRewardStatusSchema>;
export type TaskPenaltyKind = Static<typeof TaskPenaltyKindSchema>;
export type TaskPenaltyStatus = Static<typeof TaskPenaltyStatusSchema>;
export type TaskSelfAssessment = Static<typeof TaskSelfAssessmentSchema>;
export type TaskCreateInput = Static<typeof TaskCreateInputSchema>;
export type TaskUpdateInput = Static<typeof TaskUpdateInputSchema>;
export type TaskDateQuery = Static<typeof TaskDateQuerySchema>;
export type TaskListResponse = Static<typeof TaskListResponseSchema>;
export type TaskCarryoverResponse = Static<typeof TaskCarryoverResponseSchema>;
export type Chapter = Static<typeof ChapterSchema>;
export type Goal = Static<typeof GoalSchema>;
export type ChapterWithGoals = Static<typeof ChapterWithGoalsSchema>;
export type GoalMapResponse = Static<typeof GoalMapResponseSchema>;
export type ChapterCreateInput = Static<typeof ChapterCreateInputSchema>;
export type GoalCreateInput = Static<typeof GoalCreateInputSchema>;
export type GoalProgressInput = Static<typeof GoalProgressInputSchema>;
export type GoalEditInput = Static<typeof GoalEditInputSchema>;
export type GoalArchiveInput = Static<typeof GoalArchiveInputSchema>;
export type DailyReview = Static<typeof DailyReviewSchema>;
export type DailyReviewInput = Static<typeof DailyReviewInputSchema>;
export type ReviewListResponse = Static<typeof ReviewListResponseSchema>;
export type TaskResultSubmissionInput = Static<typeof TaskResultSubmissionInputSchema>;
export type TaskIncompleteInput = Static<typeof TaskIncompleteInputSchema>;
export type TaskInterruptionInput = Static<typeof TaskInterruptionInputSchema>;
export type TaskEvidence = Static<typeof TaskEvidenceSchema>;
export type TaskEvidenceCreateInput = Static<typeof TaskEvidenceCreateInputSchema>;
export type TaskEvidenceListResponse = Static<typeof TaskEvidenceListResponseSchema>;
export type TaskEvidenceMimeType = Static<typeof TaskEvidenceMimeTypeSchema>;
export type DailyReminder = Static<typeof DailyReminderSchema>;
export type DailyReminderUpdateInput = Static<typeof DailyReminderUpdateInputSchema>;
export type AvatarOutfit = Static<typeof AvatarOutfitSchema>;
export type AvatarOutfitUpdateInput = Static<typeof AvatarOutfitUpdateInputSchema>;
export type OnboardingProfile = Static<typeof OnboardingProfileSchema>;
export type OnboardingProfileUpdateInput = Static<typeof OnboardingProfileUpdateInputSchema>;
export type ProgressReward = Static<typeof ProgressRewardSchema>;
export type ProgressPenalty = Static<typeof ProgressPenaltySchema>;
export type ProgressSnapshot = Static<typeof ProgressSnapshotSchema>;
export type TaskKind = Static<typeof TaskKindSchema>;
export type DailyAttribute = Static<typeof DailyAttributeSchema>;
export type DailyTaskTemplate = Static<typeof DailyTaskTemplateSchema>;
export type DailyTaskTemplateCreateInput = Static<typeof DailyTaskTemplateCreateInputSchema>;
export type DailyTaskTemplateUpdateInput = Static<typeof DailyTaskTemplateUpdateInputSchema>;
export type DailyTaskTemplateListResponse = Static<typeof DailyTaskTemplateListResponseSchema>;
export type DayMode = Static<typeof DayModeSchema>;
export type DayState = Static<typeof DayStateSchema>;
export type DayCloseInput = Static<typeof DayCloseInputSchema>;
export type StatsSnapshot = Static<typeof StatsSnapshotSchema>;
export type WeeklyReview = Static<typeof WeeklyReviewSchema>;
export type ApiProblem = Static<typeof ApiProblemSchema>;
export type AiProposalStatus = Static<typeof AiProposalStatusSchema>;
export type AiTaskPlanRequest = Static<typeof AiTaskPlanRequestSchema>;
export type AiInterruptionRequest = Static<typeof AiInterruptionRequestSchema>;
export type AiTaskPlanContent = Static<typeof AiTaskPlanContentSchema>;
export type AiInterruptionContent = Static<typeof AiInterruptionContentSchema>;
export type AiTaskPlanProposal = Static<typeof AiTaskPlanProposalSchema>;
export type AiInterruptionProposal = Static<typeof AiInterruptionProposalSchema>;
export type AiProposal = Static<typeof AiProposalSchema>;
export type AiProposalListResponse = Static<typeof AiProposalListResponseSchema>;

export function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return candidate.status === "ok" && candidate.service === "mainline-api";
}

export function isLocalStorageStatus(value: unknown): value is LocalStorageStatus {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    candidate.status === "ready" &&
    candidate.driver === "sqlite" &&
    typeof candidate.migrationCount === "number" &&
    Number.isInteger(candidate.migrationCount) &&
    candidate.migrationCount >= 1
  );
}

export function isTask(value: unknown): value is Task {
  return Value.Check(TaskSchema, value);
}

export function isTaskListResponse(value: unknown): value is TaskListResponse {
  return Value.Check(TaskListResponseSchema, value);
}

export function isTaskCarryoverResponse(value: unknown): value is TaskCarryoverResponse {
  return Value.Check(TaskCarryoverResponseSchema, value);
}

export function isProgressSnapshot(value: unknown): value is ProgressSnapshot {
  return Value.Check(ProgressSnapshotSchema, value);
}

export function isDailyTaskTemplate(value: unknown): value is DailyTaskTemplate {
  return Value.Check(DailyTaskTemplateSchema, value);
}

export function isDailyTaskTemplateListResponse(
  value: unknown,
): value is DailyTaskTemplateListResponse {
  return Value.Check(DailyTaskTemplateListResponseSchema, value);
}

export function isDayState(value: unknown): value is DayState {
  return Value.Check(DayStateSchema, value);
}

export function isStatsSnapshot(value: unknown): value is StatsSnapshot {
  return Value.Check(StatsSnapshotSchema, value);
}

export function isWeeklyReview(value: unknown): value is WeeklyReview {
  return Value.Check(WeeklyReviewSchema, value);
}

export function isGoalMapResponse(value: unknown): value is GoalMapResponse {
  return Value.Check(GoalMapResponseSchema, value);
}

export function isChapter(value: unknown): value is Chapter {
  return Value.Check(ChapterSchema, value);
}

export function isGoal(value: unknown): value is Goal {
  return Value.Check(GoalSchema, value);
}

export function isDailyReview(value: unknown): value is DailyReview {
  return Value.Check(DailyReviewSchema, value);
}

export function isReviewListResponse(value: unknown): value is ReviewListResponse {
  return Value.Check(ReviewListResponseSchema, value);
}

export function isTaskEvidence(value: unknown): value is TaskEvidence {
  return Value.Check(TaskEvidenceSchema, value);
}

export function isTaskEvidenceListResponse(value: unknown): value is TaskEvidenceListResponse {
  return Value.Check(TaskEvidenceListResponseSchema, value);
}

export function isDailyReminder(value: unknown): value is DailyReminder {
  return Value.Check(DailyReminderSchema, value);
}

export function isOnboardingProfile(value: unknown): value is OnboardingProfile {
  return Value.Check(OnboardingProfileSchema, value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isAiTaskPlanContent(value: unknown): value is AiTaskPlanContent {
  return Value.Check(AiTaskPlanContentSchema, value);
}

export function isAiInterruptionContent(value: unknown): value is AiInterruptionContent {
  return Value.Check(AiInterruptionContentSchema, value);
}

export function isAiProposal(value: unknown): value is AiProposal {
  return Value.Check(AiProposalSchema, value);
}

export function isAiTaskPlanProposal(value: unknown): value is AiTaskPlanProposal {
  return isAiProposal(value) && value.kind === "task_plan";
}

export function isAiInterruptionProposal(value: unknown): value is AiInterruptionProposal {
  return isAiProposal(value) && value.kind === "interruption";
}

export function isAiProposalListResponse(value: unknown): value is AiProposalListResponse {
  return Value.Check(AiProposalListResponseSchema, value);
}
