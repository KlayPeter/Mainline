export interface LevelProgress {
  level: number;
  currentLevelExp: number;
  nextLevelExp: number;
}

const BASE_LEVEL_EXP = 50;
const EXP_STEP_PER_LEVEL = 25;

export function expRequiredForLevel(level: number): number {
  return BASE_LEVEL_EXP + Math.max(0, level - 1) * EXP_STEP_PER_LEVEL;
}

export function computeLevelProgress(totalExperience: number): LevelProgress {
  let remaining = Math.max(0, Math.floor(totalExperience));
  let level = 1;
  let required = expRequiredForLevel(level);

  while (remaining >= required) {
    remaining -= required;
    level += 1;
    required = expRequiredForLevel(level);
  }

  return {
    level,
    currentLevelExp: remaining,
    nextLevelExp: required,
  };
}
