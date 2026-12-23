import {
  isBackupPreview,
  isBackupRestoreResult,
  type BackupPreview,
  type BackupRestoreResult,
} from "@mainline/contracts";

const backupPath = "/api/system/backup";

export const downloadBackupUrl = backupPath;
export const latestSafetyBackupUrl = `${backupPath}/recovery/latest`;

export function safetyBackupUrl(filename: string) {
  return `${backupPath}/recovery/${encodeURIComponent(filename)}`;
}

export class BackupError extends Error {}

async function sendBackup(path: string, file: File, fallback: string): Promise<unknown> {
  const response = await fetch(`${backupPath}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: file,
  });
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = body && typeof body === "object" ? body as { code?: unknown; message?: unknown } : null;
    if (path === "restore" && response.status >= 500 && error?.code !== "BACKUP_FAILED") {
      throw new Error("没有收到可识别的恢复结果。");
    }
    const isParserError = typeof error?.code === "string" && error.code.startsWith("FST_");
    throw new BackupError(!isParserError && typeof error?.message === "string" ? error.message : fallback);
  }

  return body;
}

export async function previewBackup(file: File): Promise<BackupPreview> {
  const data = await sendBackup("preview", file, "这个文件暂时无法预览，请选择 Mainline 导出的 JSON 备份。");
  if (!isBackupPreview(data) || !Number.isFinite(Date.parse(data.exportedAt))) {
    throw new BackupError("本地服务返回了无法识别的备份预览。");
  }
  return data;
}

export async function restoreBackup(file: File): Promise<BackupRestoreResult> {
  const data = await sendBackup("restore", file, "恢复没有完成，请检查本机服务后重试。");
  if (!isBackupRestoreResult(data)) {
    throw new Error("没有收到可识别的恢复结果。");
  }
  return data;
}
