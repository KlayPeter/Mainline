import { describe, expect, it } from "vitest";

import {
  assertCalendarDate,
  canSettleExecution,
  getExperienceForAssessment,
  getFocusedSeconds,
  normalizeCreateInput,
  normalizeTitle,
} from "./task-rules.js";

describe("task-rules domain logic", () => {
  it("validates calendar dates and rejects nonexistent dates", () => {
    expect(() => assertCalendarDate("2026-12-27")).not.toThrow();
    expect(() => assertCalendarDate("2026-02-30")).toThrow("请填写真实的任务日期。");
  });

  it("normalizes titles and penalty rules on create", () => {
    expect(normalizeTitle("  写周报  ")).toBe("写周报");
    expect(() => normalizeTitle("   ")).toThrow("任务标题不能只包含空白字符。");

    expect(() =>
      normalizeCreateInput({
        title: "背单词",
        details: "",
        lane: "side",
        form: "one_off",
        scheduledDate: "2026-12-27",
        timeBlock: "evening",
        penaltyKind: "money",
        penaltyDetail: "发红包",
      }),
    ).toThrow("金钱惩罚请填写金额。");
  });

  it("calculates focused seconds and self-assessment experience deterministically", () => {
    const start = new Date("2026-12-27T10:00:00.000Z");
    const later = new Date("2026-12-27T10:02:30.000Z");
    expect(getFocusedSeconds({ focusSeconds: 40, activeStartedAt: start.toISOString() }, later)).toBe(190);
    expect(getFocusedSeconds({ focusSeconds: 40, activeStartedAt: null }, later)).toBe(40);

    expect(getExperienceForAssessment(10, "basic")).toBe(6);
    expect(getExperienceForAssessment(10, "solid")).toBe(10);
    expect(getExperienceForAssessment(10, "excellent")).toBe(12);
    expect(getExperienceForAssessment(100, "excellent")).toBe(120);
    expect(canSettleExecution("in_progress")).toBe(true);
    expect(canSettleExecution("completed")).toBe(false);
  });
});
