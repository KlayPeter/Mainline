import { describe, expect, it } from "vitest";
import { Value } from "typebox/value";

import {
  AiInterruptionContentSchema,
  AiTaskPlanContentSchema,
  BackupPreviewSchema,
  DailyTaskTemplateCreateInputSchema,
  GoalEditInputSchema,
  TaskCreateInputSchema,
  isAiInterruptionContent,
  isAiTaskPlanContent,
  isBackupPreview,
  isHealthResponse,
  isLocalStorageStatus,
} from "./index.js";

describe("@mainline/contracts", () => {
  it("validates health and storage status guards", () => {
    expect(isHealthResponse({ status: "ok", service: "mainline-api" })).toBe(true);
    expect(isHealthResponse({ status: "error", service: "mainline-api" })).toBe(false);
    expect(isLocalStorageStatus({ status: "ready", driver: "sqlite", migrationCount: 18 })).toBe(true);
    expect(isLocalStorageStatus({ status: "ready", driver: "sqlite", migrationCount: 0 })).toBe(false);
  });

  it("enforces strict schemas for task, daily template, and goal inputs", () => {
    expect(
      Value.Check(TaskCreateInputSchema, {
        title: "完成重构",
        details: "",
        lane: "main",
        form: "one_off",
        scheduledDate: "2026-12-27",
        timeBlock: "morning",
      }),
    ).toBe(true);

    expect(
      Value.Check(TaskCreateInputSchema, {
        title: "非法日期",
        details: "",
        lane: "main",
        form: "one_off",
        scheduledDate: "2026/12/27",
        timeBlock: "morning",
      }),
    ).toBe(false);

    expect(
      Value.Check(DailyTaskTemplateCreateInputSchema, {
        title: "夜跑 30 分钟",
        windowStart: "19:00",
        windowEnd: "21:00",
        attribute: "health",
        attributeAmount: 3,
      }),
    ).toBe(true);

    expect(
      Value.Check(GoalEditInputSchema, {
        chapterId: "ch-1",
        title: "发布 15 篇文章",
        definition: "持续输出",
        metric: "篇",
        targetValue: 15,
        targetDate: null,
      }),
    ).toBe(true);
  });

  it("validates AI proposal contents and backup previews", () => {
    expect(
      isAiTaskPlanContent({
        analysis: "可拆分为两步",
        suggestedLane: "main",
        suggestedForm: "one_off",
        suggestedTimeBlock: "morning",
        suggestedSteps: [{ title: "第一步", details: "先写接口" }],
      }),
    ).toBe(true);

    expect(Value.Check(AiTaskPlanContentSchema, { analysis: "" })).toBe(false);

    expect(
      isAiInterruptionContent({
        summary: "临时开会打断了进度",
        suggestedAction: "reschedule",
        suggestedAdjustment: "改期到明天上午继续",
      }),
    ).toBe(true);

    expect(Value.Check(AiInterruptionContentSchema, { summary: "ok", suggestedAction: "delete" })).toBe(false);

    expect(
      isBackupPreview({
        exportedAt: "2026-12-27T12:00:00.000Z",
        tasks: 3,
        chapters: 1,
        goals: 2,
        dailyReviews: 1,
        evidence: 0,
        missingEvidence: 0,
      }),
    ).toBe(true);

    expect(Value.Check(BackupPreviewSchema, { exportedAt: "now", tasks: -1 })).toBe(false);
  });
});
