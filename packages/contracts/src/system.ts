import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import { EvidenceDataSchema, EvidenceFilenameSchema } from "./common.js";
import { TaskEvidenceKindSchema, TaskEvidenceMimeTypeSchema } from "./tasks.js";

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

export const AiStatusSchema = Type.Object(
  {
    configured: Type.Boolean(),
    provider: Type.Literal("deepseek"),
    model: Type.String({ minLength: 1 }),
    baseUrlHost: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export type AiStatus = Static<typeof AiStatusSchema>;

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
    shopItems: Type.Optional(BackupRowsSchema),
    shopRedemptions: Type.Optional(BackupRowsSchema),
    chapters: BackupRowsSchema,
    goals: BackupRowsSchema,
    goalProgressEvents: Type.Optional(BackupRowsSchema),
    dailyReviews: BackupRowsSchema,
    dailyReminder: Type.Optional(BackupRowSchema),
    onboardingProfile: Type.Optional(BackupRowSchema),
    aiProposals: BackupRowsSchema,
    evidence: Type.Array(
      Type.Object({
        id: Type.String({ minLength: 1, maxLength: 64 }),
        taskId: Type.String({ minLength: 1, maxLength: 64 }),
        kind: TaskEvidenceKindSchema,
        originalFilename: EvidenceFilenameSchema,
        mimeType: TaskEvidenceMimeTypeSchema,
        byteSize: Type.Integer({ minimum: 1, maximum: 5 * 1024 * 1024 }),
        createdAt: Type.String({ minLength: 1, maxLength: 32 }),
        dataBase64: Type.Union([EvidenceDataSchema, Type.Null()]),
      }),
    ),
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

export function isBackupPreview(value: unknown): value is BackupPreview {
  return Value.Check(BackupPreviewSchema, value);
}

export function isBackupRestoreResult(value: unknown): value is BackupRestoreResult {
  return Value.Check(BackupRestoreResultSchema, value);
}

export function isAiStatus(value: unknown): value is AiStatus {
  return Value.Check(AiStatusSchema, value);
}
