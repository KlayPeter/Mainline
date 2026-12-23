import { Archive, ArrowCounterClockwise, DownloadSimple, UploadSimple } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  BackupMaxUploadBytes,
  type BackupPreview,
  type BackupRestoreResult,
} from "@mainline/contracts";

import { useDialogFocus } from "../daily/use-dialog-focus";
import {
  BackupError,
  downloadBackupUrl,
  latestSafetyBackupUrl,
  previewBackup,
  restoreBackup,
  safetyBackupUrl,
} from "./api";
import "./backup.css";

const dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" });

type BackupDraft = { file: File; preview: BackupPreview };
type RestoreState =
  | { phase: "preview" | "restoring" | "unknown" }
  | { phase: "failure"; message: string }
  | { phase: "restored"; result: BackupRestoreResult };

function RestoreDialog({ draft, onCancel }: { draft: BackupDraft; onCancel(): void }) {
  const dialog = useDialogFocus<HTMLElement>();
  const reload = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<RestoreState>({ phase: "preview" });
  const busy = state.phase === "restoring";
  const finished = state.phase === "restored" || state.phase === "unknown";
  const { file, preview } = draft;

  useEffect(() => {
    if (busy) dialog.current?.focus();
    if (finished) reload.current?.focus();
  }, [busy, dialog, finished]);

  async function confirmRestore() {
    setState({ phase: "restoring" });

    try {
      const result = await restoreBackup(file);
      setState({ phase: "restored", result });
    } catch (error) {
      setState(error instanceof BackupError
        ? { phase: "failure", message: error.message }
        : { phase: "unknown" });
    }
  }

  return (
    <section
      aria-describedby={finished ? undefined : "backup-restore-explanation"}
      aria-labelledby="backup-restore-heading"
      aria-modal="true"
      className="composer-backdrop"
      onKeyDown={(event) => {
        if (busy && event.key === "Tab") event.preventDefault();
        if (!busy && !finished && event.key === "Escape") onCancel();
      }}
      ref={dialog}
      role="dialog"
      tabIndex={-1}
    >
      <div className="task-composer backup-dialog">
        <header className="composer-header">
          <div>
            <h2 id="backup-restore-heading">
              {state.phase === "restored" ? "存档已恢复" : state.phase === "unknown" ? "请查看恢复结果" : "预览备份"}
            </h2>
            {!finished ? <p className="backup-file-name">{file.name}</p> : null}
          </div>
          <Archive aria-hidden="true" size={24} />
        </header>

        {finished ? (
          <>
            {state.phase === "restored" ? (
              <p role="status">恢复前的存档已在本机保留，打开后将载入刚恢复的数据。</p>
            ) : (
              <p role="alert">本地服务没有返回恢复结果。请先重新载入，确认当前存档后再决定是否重试。</p>
            )}
            <footer className="composer-actions backup-dialog__actions">
              {state.phase === "restored" ? (
                <a className="text-button" download href={safetyBackupUrl(state.result.safetyBackupFilename)}>
                  下载恢复前副本
                </a>
              ) : null}
              <button className="primary-button" onClick={() => window.location.reload()} ref={reload} type="button">
                {state.phase === "restored" ? "打开恢复后的存档" : "重新载入存档"}
              </button>
            </footer>
          </>
        ) : (
          <>
            <p className="backup-exported-at">备份时间 <time dateTime={preview.exportedAt}>{dateFormat.format(new Date(preview.exportedAt))}</time></p>
            <dl className="backup-counts">
              <div><dt>任务</dt><dd>{preview.tasks}</dd></div>
              <div><dt>章节</dt><dd>{preview.chapters}</dd></div>
              <div><dt>目标</dt><dd>{preview.goals}</dd></div>
              <div><dt>复盘</dt><dd>{preview.dailyReviews}</dd></div>
              <div><dt>凭据</dt><dd>{preview.evidence}</dd></div>
            </dl>
            {preview.missingEvidence ? (
              <p className="backup-note">备份中有 {preview.missingEvidence} 份凭据缺少原图。</p>
            ) : null}
            <p className="backup-note" id="backup-restore-explanation">
              恢复将替换当前本机存档。系统会先保存一份恢复前副本。
            </p>
            {busy ? <p className="task-state" role="status">正在恢复存档…</p> : null}
            {state.phase === "failure" ? <p className="form-error" role="alert">{state.message}</p> : null}
            <footer className="composer-actions backup-dialog__actions">
              <button className="text-button" disabled={busy} onClick={onCancel} type="button">取消</button>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => void confirmRestore()}
                type="button"
              >
                替换并恢复
              </button>
            </footer>
          </>
        )}
      </div>
    </section>
  );
}

export function BackupPanel() {
  const picker = useRef<HTMLInputElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const [hasSafetyBackup, setHasSafetyBackup] = useState(false);
  const [checking, setChecking] = useState(false);
  const [draft, setDraft] = useState<BackupDraft>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(latestSafetyBackupUrl, { method: "HEAD", cache: "no-store", signal: controller.signal })
      .then((response) => setHasSafetyBackup(response.ok))
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setError(null);
    if (file.size > BackupMaxUploadBytes) {
      setError(`备份文件不能超过 ${BackupMaxUploadBytes / (1024 * 1024)} MB。`);
      return;
    }

    setChecking(true);
    try {
      const preview = await previewBackup(file);
      importButton.current?.focus();
      setDraft({ file, preview });
    } catch (cause) {
      setError(cause instanceof BackupError ? cause.message : "暂时无法预览备份，请检查本机服务后重试。");
    } finally {
      setChecking(false);
    }
  }

  return (
    <section aria-labelledby="backup-heading" className="task-section local-backup">
      <header className="backup-header">
        <Archive aria-hidden="true" size={22} weight="duotone" />
        <div>
          <h2 id="backup-heading">本地备份</h2>
          <p>下载完整存档，也可以选取之前导出的 JSON 恢复。</p>
        </div>
      </header>
      <div className="backup-actions">
        <a className="small-action" download href={downloadBackupUrl}>
          <DownloadSimple aria-hidden="true" size={17} /> 导出备份
        </a>
        <button
          aria-disabled={checking}
          className="small-action"
          onClick={() => { if (!checking) picker.current?.click(); }}
          ref={importButton}
          type="button"
        >
          <UploadSimple aria-hidden="true" size={17} /> 导入备份
        </button>
        <input
          accept=".json,application/json"
          aria-label="选择备份文件"
          hidden
          onChange={(event) => void selectFile(event)}
          ref={picker}
          type="file"
        />
      </div>
      {checking ? <p className="task-state" role="status">正在读取备份…</p> : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {hasSafetyBackup ? (
        <a className="text-button backup-safety-link" download href={latestSafetyBackupUrl}>
          <ArrowCounterClockwise aria-hidden="true" size={16} /> 下载上次恢复前的副本
        </a>
      ) : null}
      {draft ? <RestoreDialog draft={draft} onCancel={() => setDraft(undefined)} /> : null}
    </section>
  );
}
