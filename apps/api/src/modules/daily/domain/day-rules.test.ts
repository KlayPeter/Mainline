import { describe, expect, it } from "vitest";

import {
  computeDayCloseSettlement,
  mergeGrants,
  normalizeTemplateInput,
  timeBlockFor,
} from "./day-rules.js";

describe("day-rules domain logic", () => {
  it("maps clock windows to time blocks", () => {
    expect(timeBlockFor(null)).toBe("anytime");
    expect(timeBlockFor("07:30")).toBe("morning");
    expect(timeBlockFor("14:00")).toBe("afternoon");
    expect(timeBlockFor("21:00")).toBe("evening");
  });

  it("caps missed mood penalty and awards all-done bonus", () => {
    const missed = computeDayCloseSettlement(
      { total: 5, completed: 0, requiredTotal: 5, requiredCompleted: 0 },
      "auto",
      60,
    );
    expect(missed.missMood).toBe(-6);
    expect(missed.allDonePoints).toBe(0);

    const allDone = computeDayCloseSettlement(
      { total: 2, completed: 2, requiredTotal: 2, requiredCompleted: 2 },
      "sleep",
      60,
    );
    expect(allDone.allDone).toBe(true);
    expect(allDone.allDonePoints).toBe(2);
    expect(allDone.missMood).toBe(0);
  });

  it("merges duplicate stat grants and validates template input", () => {
    expect(mergeGrants([["mood", 2], ["mood", -1], ["points", 0], ["points", 2]])).toEqual([
      { stat: "mood", amount: 1 },
      { stat: "points", amount: 2 },
    ]);

    expect(() => normalizeTemplateInput({ title: "  " }, "2026-12-27")).toThrow("日常标题不能为空。");
    expect(() => normalizeTemplateInput({ title: "早起", windowStart: "25:00" }, "2026-12-27")).toThrow(
      "时间请使用 HH:MM 格式。",
    );
  });
});
