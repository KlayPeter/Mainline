import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import {
  ChapterSchema,
  DailyReminderSchema,
  DailyReviewSchema,
  DailyTaskTemplateSchema,
  GoalSchema,
  OnboardingProfileSchema,
  ShopItemSchema,
  ShopRedemptionSchema,
  TaskSchema,
  isAiProposal,
  isChapter,
  isDailyReminder,
  isDailyReview,
  isDailyTaskTemplate,
  isGoal,
  isOnboardingProfile,
  isShopItem,
  isShopRedemption,
  isTask,
  type BackupDocument,
  type BackupPreview,
  type TaskEvidenceMimeType,
} from "@mainline/contracts";

import { LocalDatabase } from "../database/local-database.js";
import { isAvatarImage, isMatchingImage } from "../evidence/image-signature.js";

type DataRow = Record<string, string | number | null>;

const tables = {
  chapters: "chapters",
  goals: "goals",
  goalProgressEvents: "goal_progress_events",
  dailyTaskTemplates: "daily_task_templates",
  days: "days",
  tasks: "tasks",
  taskExecutionEvents: "task_execution_events",
  dailyReviews: "daily_reviews",
  dailyReminder: "daily_reminder_settings",
  onboardingProfile: "onboarding_profile",
  aiProposals: "ai_proposals",
  statLedger: "stat_ledger",
  shopItems: "reward_shop_items",
  shopRedemptions: "reward_redemptions",
  evidence: "task_evidence",
} as const;

type TableName = typeof tables[keyof typeof tables];
type BackupRows = Map<TableName, DataRow[]>;

interface EvidenceImage {
  row: DataRow;
  fileId: string;
  mimeType: TaskEvidenceMimeType;
  content: Buffer | null;
}

export class InvalidBackup extends Error {}

function validDate(value: string): boolean {
  const time = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(time)
    && new Date(time).toISOString().slice(0, 10) === value;
}

function validTimestamp(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T/.test(value) && validDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}

function readEvidence(item: BackupDocument["data"]["evidence"][number]): EvidenceImage {
  const content = item.dataBase64 === null ? null : Buffer.from(item.dataBase64, "base64");
  if (content && (
    content.length !== item.byteSize
    || content.toString("base64") !== item.dataBase64
    || !isMatchingImage(content, item.mimeType)
  )) {
    throw new InvalidBackup("备份含有无效的凭据图片。");
  }

  const fileId = randomUUID();
  return {
    fileId,
    content,
    mimeType: item.mimeType,
    row: {
      id: item.id,
      task_id: item.taskId,
      kind: item.kind,
      original_filename: item.originalFilename,
      stored_filename: fileId,
      mime_type: item.mimeType,
      byte_size: item.byteSize,
      created_at: item.createdAt,
    },
  };
}

function normalizeRows(database: DatabaseSync, table: TableName, rows: Record<string, unknown>[]): DataRow[] {
  const metadata = database.prepare("SELECT name, type FROM pragma_table_info(?)").all(table);
  const types = new Map(metadata.map(({ name, type }) => [name, type]));

  return rows.map((row) => {
    const normalized: DataRow = {};
    for (const [name, value] of Object.entries(row)) {
      const type = types.get(name);
      if (!type || (value !== null && (
        type === "TEXT" ? typeof value !== "string" : typeof value !== "number" || !Number.isSafeInteger(value)
      ))) {
        throw new InvalidBackup("备份包含无法识别的记录字段。");
      }

      if (typeof value === "string" && (
        ((name === "date" || name.endsWith("_date") || name.endsWith("_on")) && !validDate(value))
        || (name.endsWith("_at") && !validTimestamp(value))
      )) {
        throw new InvalidBackup("备份包含无效的日期或时间。");
      }

      normalized[name] = value as DataRow[string];
    }
    return normalized;
  });
}

export function replaceBackupRows(database: DatabaseSync, data: BackupRows): void {
  for (const table of Object.values(tables).reverse()) {
    if (data.has(table)) {
      database.exec(`DELETE FROM ${table}`);
    }
  }

  for (const [table, rows] of data) {
    const inserts = new Map<string, ReturnType<DatabaseSync["prepare"]>>();
    for (const row of rows) {
      const columns = Object.keys(row).join(", ");
      let statement = inserts.get(columns);
      if (!statement) {
        const placeholders = Object.keys(row).map(() => "?").join(", ");
        statement = database.prepare(`INSERT INTO ${table} (${columns}) VALUES (${placeholders})`);
        inserts.set(columns, statement);
      }
      statement.run(...Object.values(row));
    }
  }
}

function checkDomainRows(data: BackupRows): void {
  const entitySchemas = [
    ["tasks", TaskSchema, isTask],
    ["chapters", ChapterSchema, isChapter],
    ["goals", GoalSchema, isGoal],
    ["daily_reviews", DailyReviewSchema, isDailyReview],
    ["daily_task_templates", DailyTaskTemplateSchema, isDailyTaskTemplate],
    ["daily_reminder_settings", DailyReminderSchema, isDailyReminder],
    ["onboarding_profile", OnboardingProfileSchema, isOnboardingProfile],
    ["reward_shop_items", ShopItemSchema, isShopItem],
    ["reward_redemptions", ShopRedemptionSchema, isShopRedemption],
  ] as const;

  for (const [table, schema, check] of entitySchemas) {
    for (const row of data.get(table) ?? []) {
      const entity = Object.fromEntries(Object.entries(schema.properties).map(([key, property]) => {
        const sqlName = key === "completedAt" && table === "onboarding_profile"
          ? "onboarding_completed_at"
          : key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
        const value = row[sqlName];
        if (key === "linkedTaskCount") return [key, 0];
        if (key === "metricLocked") return [key, false];
        if (key === "completed") return [key, row.onboarding_completed_at !== null];
        return [key, "type" in property && property.type === "boolean" ? value === 1 : value];
      }));

      if (!check(entity) || (table === "onboarding_profile" && typeof row.avatar_image === "string"
        && !isAvatarImage(row.avatar_image))) {
        throw new InvalidBackup("备份中的记录超出当前版本支持的范围。");
      }
    }
  }

  for (const row of data.get("ai_proposals") ?? []) {
    const proposal: unknown = JSON.parse(String(row.payload_json));
    if (!isAiProposal(proposal) || proposal.id !== row.id || proposal.kind !== row.kind) {
      throw new InvalidBackup("备份含有无效的 AI 提案。");
    }
  }
}

export function prepareBackup(document: BackupDocument): {
  preview: BackupPreview;
  data: BackupRows;
  evidence: EvidenceImage[];
} {
  if (!validTimestamp(document.exportedAt) || Object.keys(document.data).some((key) => !Object.hasOwn(tables, key))) {
    throw new InvalidBackup("备份的日期或数据版本无法识别。");
  }

  const evidence = document.data.evidence.map(readEvidence);
  const staging = new LocalDatabase(":memory:");
  try {
    const database = staging.getConnection();
    const stored = new Map<TableName, DataRow[]>();
    for (const [key, table] of Object.entries(tables) as [keyof typeof tables, TableName][]) {
      if (key === "evidence") {
        stored.set(table, normalizeRows(database, table, evidence.map(({ row }) => row)));
        continue;
      }
      const input = document.data[key];
      if (!input) continue;
      const rows = Array.isArray(input) ? input : [{ id: 1, ...input }];
      // The daily migration classified existing main tasks before the column was exported.
      const upgraded = key === "tasks" ? rows.map((row) =>
        row.lane === "main" && !Object.hasOwn(row, "kind") ? { ...row, kind: "main" } : row,
      ) : rows;
      stored.set(table, normalizeRows(database, table, upgraded));
    }
    replaceBackupRows(database, stored);

    const data: BackupRows = new Map(Object.values(tables).map((table) => [
      table,
      database.prepare(`SELECT * FROM ${table}`).all() as DataRow[],
    ]));
    checkDomainRows(data);

    return {
      data,
      evidence,
      preview: {
        exportedAt: document.exportedAt,
        tasks: document.data.tasks.length,
        chapters: document.data.chapters.length,
        goals: document.data.goals.length,
        dailyReviews: document.data.dailyReviews.length,
        evidence: evidence.length,
        missingEvidence: evidence.filter(({ content }) => content === null).length,
      },
    };
  } catch (error) {
    if (error instanceof InvalidBackup) throw error;
    throw new InvalidBackup("备份中的记录不完整、重复或关联不一致。");
  } finally {
    staging.close();
  }
}
