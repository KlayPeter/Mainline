import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BackupPanel } from "./BackupPanel";

const preview = {
  exportedAt: "2026-12-24T12:00:00.000Z",
  tasks: 2,
  chapters: 1,
  goals: 0,
  dailyReviews: 1,
  evidence: 0,
  missingEvidence: 0,
};
const safetyBackupFilename = "mainline-before-restore-2026-12-24T12-00-00Z-0f540395-f489-4d3b-9bc4-06081202060a.json";
const backup = new File(["{}"], "mainline-backup.json", { type: "application/json" });

function selectBackup() {
  fireEvent.change(screen.getByLabelText("选择备份文件"), { target: { files: [backup] } });
}

describe("BackupPanel", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("previews the selected file, waits for explicit restore, and offers the prior copy", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json(preview))
      .mockResolvedValueOnce(Response.json(preview))
      .mockResolvedValueOnce(Response.json({ restoredAt: preview.exportedAt, safetyBackupFilename }));
    vi.stubGlobal("fetch", fetchMock);

    render(<BackupPanel />);
    expect(screen.getByRole("link", { name: "导出备份" })).toHaveAttribute("href", "/api/system/backup");
    selectBackup();
    let dialog = await screen.findByRole("dialog", { name: "预览备份" });
    expect(within(dialog).getByText(backup.name)).toBeVisible();
    expect(within(dialog).getByText("任务")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith("/api/system/backup/preview", expect.objectContaining({ method: "POST", body: backup }));

    fireEvent.click(within(dialog).getByRole("button", { name: "取消" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    selectBackup();
    dialog = await screen.findByRole("dialog", { name: "预览备份" });
    fireEvent.click(within(dialog).getByRole("button", { name: "替换并恢复" }));
    dialog = await screen.findByRole("dialog", { name: "存档已恢复" });
    expect(fetchMock).toHaveBeenLastCalledWith("/api/system/backup/restore", expect.objectContaining({ method: "POST", body: backup }));
    expect(within(dialog).getByRole("link", { name: "下载恢复前副本" }))
      .toHaveAttribute("href", `/api/system/backup/recovery/${safetyBackupFilename}`);
    expect(within(dialog).getByRole("button", { name: "打开恢复后的存档" })).toHaveFocus();
  });

  it("leaves the restore action unavailable when preview rejects the file", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(Response.json({ message: "不是有效的备份文件。" }, { status: 422 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<BackupPanel />);
    selectBackup();
    expect(await screen.findByRole("alert")).toHaveTextContent("不是有效的备份文件。");
    expect(screen.queryByRole("button", { name: "替换并恢复" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "下载上次恢复前的副本" }))
      .toHaveAttribute("href", "/api/system/backup/recovery/latest");
  });

  it("asks the user to reload when no definite restore outcome comes back", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json(preview))
      .mockResolvedValueOnce(new Response(null, { status: 502 })));

    render(<BackupPanel />);
    selectBackup();
    const previewDialog = await screen.findByRole("dialog", { name: "预览备份" });
    fireEvent.click(within(previewDialog).getByRole("button", { name: "替换并恢复" }));
    const resultDialog = await screen.findByRole("dialog", { name: "请查看恢复结果" });

    expect(within(resultDialog).getByRole("button", { name: "重新载入存档" })).toHaveFocus();
    expect(within(resultDialog).queryByRole("button", { name: "替换并恢复" })).not.toBeInTheDocument();
  });
});
