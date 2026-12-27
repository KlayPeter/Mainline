import { createReadStream } from "node:fs";
import {
  AiStatusSchema,
  ApiProblemSchema,
  BackupDocumentSchema,
  BackupMaxUploadBytes,
  BackupPreviewSchema,
  BackupRecoveryParamsSchema,
  BackupRestoreResultSchema,
  HealthResponseSchema,
  LocalStorageStatusSchema,
  type BackupDocument,
} from "@mainline/contracts";
import type { FastifyInstance, FastifyReply } from "fastify";

import type { LocalDatabase } from "../../platform/database/local-database.js";
import { BackupRestoreFailed, type LocalBackupService } from "../../platform/backup/local-backup-service.js";
import { InvalidBackup } from "../../platform/backup/restore-data.js";
import { getAiStatus, getHealth, getStorageStatus } from "./service.js";

interface SystemRoutesOptions {
  database: LocalDatabase;
  backupService: LocalBackupService;
}

function sendBackupError(error: unknown, reply: FastifyReply) {
  if (error instanceof InvalidBackup) {
    return reply.code(422).send({ code: "BACKUP_INVALID", message: error.message });
  }

  const message = error instanceof BackupRestoreFailed
    ? error.message
    : "备份操作没有完成，当前存档未替换。";
  return reply.code(500).send({ code: "BACKUP_FAILED", message });
}

export async function registerSystemRoutes(
  app: FastifyInstance,
  options: SystemRoutesOptions,
): Promise<void> {
  app.get(
    "/health",
    {
      schema: {
        response: {
          200: HealthResponseSchema,
        },
      },
    },
    async () => getHealth(),
  );

  app.get(
    "/system/storage",
    {
      schema: {
        response: {
          200: LocalStorageStatusSchema,
        },
      },
    },
    async () => getStorageStatus(options.database),
  );

  app.get(
    "/system/ai-status",
    {
      schema: {
        response: {
          200: AiStatusSchema,
        },
      },
    },
    async () => getAiStatus(),
  );

  app.get(
    "/system/backup",
    async (_request, reply) => {
      const backup = options.backupService.create();
      const date = backup.exportedAt.slice(0, 10);
      return reply
        .header("content-disposition", `attachment; filename=mainline-backup-${date}.json`)
        .header("cache-control", "no-store")
        .type("application/json; charset=utf-8")
        .send(JSON.stringify(backup));
    },
  );

  app.post<{ Body: BackupDocument }>(
    "/system/backup/preview",
    {
      bodyLimit: BackupMaxUploadBytes,
      schema: {
        body: BackupDocumentSchema,
        response: { 200: BackupPreviewSchema, 422: ApiProblemSchema, 500: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.backupService.preview(request.body);
      } catch (error) {
        return sendBackupError(error, reply);
      }
    },
  );

  app.post<{ Body: BackupDocument }>(
    "/system/backup/restore",
    {
      bodyLimit: BackupMaxUploadBytes,
      schema: {
        body: BackupDocumentSchema,
        response: { 200: BackupRestoreResultSchema, 422: ApiProblemSchema, 500: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.backupService.restore(request.body);
      } catch (error) {
        return sendBackupError(error, reply);
      }
    },
  );

  app.get<{ Params: { filename: string } }>(
    "/system/backup/recovery/:filename",
    {
      schema: {
        params: BackupRecoveryParamsSchema,
        response: { 404: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      const recovery = options.backupService.findRecovery(request.params.filename);
      if (!recovery) {
        return reply.code(404).send({ code: "BACKUP_NOT_FOUND", message: "没有找到这份安全副本。" });
      }

      reply.header("content-disposition", `attachment; filename=${recovery.filename}`)
        .header("cache-control", "no-store")
        .type("application/json; charset=utf-8");
      return request.method === "HEAD" ? reply.send() : reply.send(createReadStream(recovery.path));
    },
  );
}
