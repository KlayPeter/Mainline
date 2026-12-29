import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";

const date = "2026-08-14";
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const apps: ReturnType<typeof createApp>[] = [];
const directories: string[] = [];

function openStore(directory = mkdtempSync(join(tmpdir(), "mainline-backup-test-"))) {
  if (!directories.includes(directory)) directories.push(directory);
  const evidenceDirectory = join(directory, "evidence");
  const app = createApp({
    databasePath: join(directory, "local.sqlite"),
    evidenceDirectory,
    now: () => new Date(`${date}T12:00:00`),
  });
  apps.push(app);
  return { app, directory, evidenceDirectory };
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

async function createTask(app: ReturnType<typeof createApp>, title: string) {
  const response = await app.inject({
    method: "POST",
    url: "/tasks",
    payload: {
      title,
      details: "",
      lane: "main",
      form: "one_off",
      scheduledDate: date,
      timeBlock: "morning",
      penaltyKind: "custom",
      penaltyDetail: "整理桌面",
    },
  });
  expect(response.statusCode).toBe(201);
  return response.json().id as string;
}

async function uploadEvidence(app: ReturnType<typeof createApp>, taskId: string) {
  const incomplete = await app.inject({ method: "POST", url: `/tasks/${taskId}/mark-incomplete`, payload: {} });
  expect(incomplete.statusCode).toBe(200);
  const uploaded = await app.inject({
    method: "POST",
    url: "/evidence",
    payload: { taskId, filename: "记录.png", mimeType: "image/png", dataBase64: pngSignature.toString("base64") },
  });
  expect(uploaded.statusCode).toBe(201);
  return uploaded.json().id as string;
}

function importBackup(app: ReturnType<typeof createApp>, mode: "preview" | "restore", payload: string) {
  return app.inject({
    method: "POST",
    url: `/system/backup/${mode}`,
    headers: { "content-type": "application/json" },
    payload,
  });
}

describe("local backup restore", () => {
  it("round-trips a custom portrait, rejects damaged input and resets for older profiles", async () => {
    const { app } = openStore();
    // Solid black 512 x 512 JPEG.
    const image = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRof"
      + "Hh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAIAAgABAREA/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/"
      + "xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAA/AJ/" + "A".repeat(1365) + "f//Z";
    const save = (value: string | null) => app.inject({
      method: "PATCH", url: "/onboarding/avatar-image", payload: { image: value },
    });
    expect((await save(image)).json()).toMatchObject({ avatarImage: image, completed: false });
    const outfit = await app.inject({
      method: "PATCH", url: "/onboarding/avatar-outfit", payload: { outfit: "orange" },
    });
    expect(outfit.json()).toMatchObject({ avatarImage: image, avatarOutfit: "orange" });
    const backup = (await app.inject("/system/backup")).json();
    expect(backup.data.onboardingProfile.avatar_image).toBe(image);
    expect((await save(null)).json()).toMatchObject({ avatarImage: null, avatarOutfit: "orange" });
    expect((await importBackup(app, "restore", JSON.stringify(backup))).statusCode).toBe(200);
    expect((await app.inject("/onboarding/profile")).json().avatarImage).toBe(image);
    backup.data.onboardingProfile.avatar_image = image.slice(0, -4);
    expect((await importBackup(app, "preview", JSON.stringify(backup))).statusCode).toBe(422);
    expect((await importBackup(app, "restore", JSON.stringify(backup))).statusCode).toBe(422);
    expect((await app.inject("/onboarding/profile")).json().avatarImage).toBe(image);
    delete backup.data.onboardingProfile.avatar_image;
    expect((await importBackup(app, "restore", JSON.stringify(backup))).statusCode).toBe(200);
    expect((await app.inject("/onboarding/profile")).json().avatarImage).toBeNull();
  });

  it("previews without writes and restores tasks, images, and a downloadable pre-restore copy", async () => {
    const { app, directory, evidenceDirectory } = openStore();
    const first = await createTask(app, "备份里的任务");
    const firstEvidence = await uploadEvidence(app, first);
    const backup = await app.inject({ method: "GET", url: "/system/backup" });
    const second = await createTask(app, "恢复前的任务");
    const secondEvidence = await uploadEvidence(app, second);
    const before = (await app.inject({ method: "GET", url: "/system/backup" })).json().data;

    const preview = await importBackup(app, "preview", backup.body);
    expect(preview.statusCode, preview.body).toBe(200);
    expect(preview.json()).toMatchObject({ tasks: 1, evidence: 1, missingEvidence: 0 });
    expect((await app.inject({ method: "GET", url: "/system/backup" })).json().data).toEqual(before);
    expect(readdirSync(evidenceDirectory)).toHaveLength(2);
    const missingSafetyCopy = await app.inject({ method: "HEAD", url: "/system/backup/recovery/latest" });
    expect(missingSafetyCopy.statusCode).toBe(404);

    const restored = await importBackup(app, "restore", backup.body);
    expect(restored.statusCode, restored.body).toBe(200);
    const { safetyBackupFilename } = restored.json();
    expect((await app.inject({ method: "HEAD", url: "/system/backup/recovery/latest" })).statusCode).toBe(200);
    const recovery = await app.inject({ method: "GET", url: `/system/backup/recovery/${safetyBackupFilename}` });
    expect(recovery.json().data).toEqual(before);
    expect(readdirSync(evidenceDirectory)).toHaveLength(1);

    const reopened = openStore(directory).app;
    expect((await reopened.inject({ method: "GET", url: "/system/backup" })).json().data).toEqual(backup.json().data);
    expect((await reopened.inject({ method: "GET", url: `/evidence/${firstEvidence}/file` })).rawPayload).toEqual(pngSignature);
    expect((await reopened.inject({ method: "GET", url: `/evidence/${secondEvidence}/file` })).statusCode).toBe(404);
    expect((await importBackup(reopened, "restore", recovery.body)).statusCode).toBe(200);
    expect((await reopened.inject({ method: "GET", url: `/evidence/${secondEvidence}/file` })).rawPayload).toEqual(pngSignature);
  });

  it("validates relational records before replacement and preserves current data if safety backup cannot be written", async () => {
    const { app, directory, evidenceDirectory } = openStore();
    await uploadEvidence(app, await createTask(app, "保留当前任务"));
    const backup = await app.inject({ method: "GET", url: "/system/backup" });
    const invalid = backup.json();
    invalid.data.evidence[0].taskId = "missing-task";
    expect((await importBackup(app, "preview", JSON.stringify(invalid))).statusCode).toBe(422);
    expect((await importBackup(app, "restore", JSON.stringify(invalid))).statusCode).toBe(422);

    writeFileSync(join(directory, "backups"), "backup destination unavailable");
    expect((await importBackup(app, "restore", backup.body)).statusCode).toBe(500);
    expect((await app.inject({ method: "GET", url: "/system/backup" })).json().data).toEqual(backup.json().data);
    expect(readdirSync(evidenceDirectory)).toHaveLength(1);
  });

  it("imports v1 backups exported before daily, execution, outfit, and profile fields were added", async () => {
    const { app } = openStore();
    await createTask(app, "旧版主线");
    const { exportedAt, data } = (await app.inject({ method: "GET", url: "/system/backup" })).json();
    const { kind: _kind, focus_seconds: _focus, ...olderTask } = data.tasks[0];
    const legacy = JSON.stringify({
      format: "mainline-local-backup",
      version: 1,
      exportedAt,
      data: {
        tasks: [olderTask],
        chapters: [],
        goals: [],
        dailyReviews: [],
        aiProposals: [],
        evidence: [],
      },
    });

    const restored = await importBackup(app, "restore", legacy);
    expect(restored.statusCode, restored.body).toBe(200);
    expect((await app.inject({ method: "GET", url: "/system/backup" })).json().data).toMatchObject({
      tasks: [{ title: "旧版主线", kind: "main", focus_seconds: 0 }],
      dailyReminder: { enabled: 0 },
      onboardingProfile: { avatar_outfit: "black" },
    });
  });
});
