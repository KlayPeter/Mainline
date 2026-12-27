import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

import { BackupMaxUploadBytes, BackupRecoveryFilenamePattern, type BackupDocument, type BackupPreview, type BackupRestoreResult } from "@mainline/contracts";

import { LocalEvidenceStore } from "../evidence/local-evidence-store.js";
import { prepareBackup, replaceBackupRows } from "./restore-data.js";

const recoveryFilename = new RegExp(BackupRecoveryFilenamePattern);
const ownedEvidenceFilename = /^[a-f0-9-]{36}\.(?:jpg|png|webp)$/;

export class BackupRestoreFailed extends Error {}

interface EvidenceBackupRow {
  id: string;
  taskId: string;
  kind: "penalty";
  originalFilename: string;
  storedFilename: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export interface LocalBackupDocument {
  format: "mainline-local-backup";
  version: 1;
  exportedAt: string;
  data: {
    tasks: unknown[];
    taskExecutionEvents: unknown[];
    dailyTaskTemplates: unknown[];
    days: unknown[];
    statLedger: unknown[];
    shopItems: unknown[];
    shopRedemptions: unknown[];
    chapters: unknown[];
    goals: unknown[];
    goalProgressEvents: unknown[];
    dailyReviews: unknown[];
    dailyReminder: unknown;
    onboardingProfile: unknown;
    aiProposals: unknown[];
    evidence: Array<Omit<EvidenceBackupRow, "storedFilename"> & { dataBase64: string | null }>;
  };
}

export class LocalBackupService {
  private temporaryRecoveryDirectory?: string;

  constructor(
    private readonly database: DatabaseSync,
    private readonly evidenceStore: LocalEvidenceStore,
    private readonly recoveryDirectory?: string,
  ) {}

  create(): LocalBackupDocument {
    const evidenceRows = this.database.prepare(`
      SELECT
        id,
        task_id AS taskId,
        kind,
        original_filename AS originalFilename,
        stored_filename AS storedFilename,
        mime_type AS mimeType,
        byte_size AS byteSize,
        created_at AS createdAt
      FROM task_evidence
      ORDER BY created_at ASC
    `).all() as unknown as EvidenceBackupRow[];

    return {
      format: "mainline-local-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        tasks: this.database.prepare("SELECT * FROM tasks ORDER BY created_at ASC").all() as unknown[],
        taskExecutionEvents: this.database.prepare("SELECT * FROM task_execution_events ORDER BY occurred_at ASC").all() as unknown[],
        dailyTaskTemplates: this.database.prepare("SELECT * FROM daily_task_templates ORDER BY created_at ASC").all() as unknown[],
        days: this.database.prepare("SELECT * FROM days ORDER BY date ASC").all() as unknown[],
        statLedger: this.database.prepare("SELECT * FROM stat_ledger ORDER BY created_at ASC").all() as unknown[],
        shopItems: this.database.prepare("SELECT * FROM reward_shop_items ORDER BY created_at ASC").all() as unknown[],
        shopRedemptions: this.database.prepare("SELECT * FROM reward_redemptions ORDER BY redeemed_at ASC").all() as unknown[],
        chapters: this.database.prepare("SELECT * FROM chapters ORDER BY created_at ASC").all() as unknown[],
        goals: this.database.prepare("SELECT * FROM goals ORDER BY created_at ASC").all() as unknown[],
        goalProgressEvents: this.database.prepare("SELECT * FROM goal_progress_events ORDER BY id").all() as unknown[],
        dailyReviews: this.database.prepare("SELECT * FROM daily_reviews ORDER BY date ASC").all() as unknown[],
        dailyReminder: this.database.prepare("SELECT enabled, time, updated_at FROM daily_reminder_settings WHERE id = 1").get() as unknown,
        onboardingProfile: this.database.prepare("SELECT * FROM onboarding_profile WHERE id = 1").get() as unknown,
        aiProposals: this.database.prepare("SELECT * FROM ai_proposals ORDER BY created_at ASC").all() as unknown[],
        evidence: evidenceRows.map(({ storedFilename, ...evidence }) => ({
          ...evidence,
          dataBase64: this.readEvidence(storedFilename),
        })),
      },
    };
  }

  preview(document: BackupDocument): BackupPreview {
    return prepareBackup(document).preview;
  }

  restore(document: BackupDocument): BackupRestoreResult {
    const { data, evidence } = prepareBackup(document);
    const newFilenames = new Set<string>();

    this.database.exec("BEGIN IMMEDIATE");
    let previousFilenames: string[];
    let result: BackupRestoreResult;
    try {
      const current = this.create();
      const copiedEvidence = new Set(current.data.evidence.filter(({ dataBase64 }) => dataBase64 !== null).map(({ id }) => id));
      previousFilenames = this.database.prepare("SELECT id, stored_filename FROM task_evidence")
        .all().filter(({ id }) => copiedEvidence.has(String(id)))
        .map(({ stored_filename }) => String(stored_filename));
      const restoredAt = new Date().toISOString();
      const safetyBackupFilename = this.writeRecovery(restoredAt, current);

      data.set("task_evidence", evidence.map(({ row, fileId, mimeType, content }) => {
        if (!content) return row;
        const filename = this.evidenceStore.write(fileId, mimeType, content);
        newFilenames.add(filename);
        return { ...row, stored_filename: filename };
      }));
      replaceBackupRows(this.database, data);
      this.database.exec("COMMIT");
      result = { restoredAt, safetyBackupFilename };
    } catch (error) {
      this.database.exec("ROLLBACK");
      this.removeEvidence(newFilenames);
      throw error;
    }

    this.removeEvidence(previousFilenames.filter((filename) =>
      ownedEvidenceFilename.test(filename) && !newFilenames.has(filename),
    ));
    return result;
  }

  findRecovery(requested: string): { filename: string; path: string } | undefined {
    const directory = this.recoveryDirectory ?? this.temporaryRecoveryDirectory;
    if (!directory || !existsSync(directory)) return undefined;
    const filename = requested === "latest"
      ? readdirSync(directory).filter((name) => recoveryFilename.test(name)).sort().at(-1)
      : requested;
    if (!filename || !recoveryFilename.test(filename)) return undefined;

    const path = join(directory, filename);
    return statSync(path, { throwIfNoEntry: false })?.isFile() ? { filename, path } : undefined;
  }

  close(): void {
    if (this.temporaryRecoveryDirectory) {
      rmSync(this.temporaryRecoveryDirectory, { recursive: true, force: true });
    }
  }

  private writeRecovery(now: string, current: LocalBackupDocument): string {
    const snapshot = JSON.stringify(current);
    if (Buffer.byteLength(snapshot) > BackupMaxUploadBytes) {
      throw new BackupRestoreFailed("当前存档过大，无法创建可导入的安全副本，已停止恢复。");
    }

    const directory = this.recoveryDirectory
      ?? (this.temporaryRecoveryDirectory ??= mkdtempSync(join(tmpdir(), "mainline-recovery-")));
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const filename = `mainline-before-restore-${now.replace(/[:.]/g, "-")}-${randomUUID()}.json`;
    const path = join(directory, filename);
    const temporaryPath = `${path}.tmp`;
    try {
      writeFileSync(temporaryPath, snapshot, { flag: "wx", mode: 0o600, flush: true });
      renameSync(temporaryPath, path);
    } catch (error) {
      rmSync(temporaryPath, { force: true });
      throw error;
    }
    return filename;
  }

  private removeEvidence(filenames: Iterable<string>): void {
    for (const filename of filenames) {
      try {
        this.evidenceStore.remove(filename);
      } catch {
        // Cleanup can be retried without changing any committed database references.
      }
    }
  }

  private readEvidence(filename: string): string | null {
    try {
      return this.evidenceStore.read(filename).toString("base64");
    } catch {
      return null;
    }
  }
}
