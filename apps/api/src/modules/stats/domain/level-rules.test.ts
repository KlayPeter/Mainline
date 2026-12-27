import { describe, expect, it } from "vitest";

import { computeLevelProgress, expRequiredForLevel } from "./level-rules.js";

describe("stats level-rules", () => {
  it("computes deterministic level progression from total experience", () => {
    expect(expRequiredForLevel(1)).toBe(50);
    expect(expRequiredForLevel(2)).toBe(75);

    expect(computeLevelProgress(0)).toEqual({ level: 1, currentLevelExp: 0, nextLevelExp: 50 });
    expect(computeLevelProgress(49)).toEqual({ level: 1, currentLevelExp: 49, nextLevelExp: 50 });
    expect(computeLevelProgress(50)).toEqual({ level: 2, currentLevelExp: 0, nextLevelExp: 75 });
    expect(computeLevelProgress(125)).toEqual({ level: 3, currentLevelExp: 0, nextLevelExp: 100 });
    expect(computeLevelProgress(150)).toEqual({ level: 3, currentLevelExp: 25, nextLevelExp: 100 });
  });
});
