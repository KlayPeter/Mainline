import type {
  DailyAttribute,
  DailyTaskTemplate,
  DailyTaskTemplateCreateInput,
  DailyTaskTemplateUpdateInput,
  DayMode,
  Task,
} from "@mainline/contracts";

import type { StatGrant, StatName } from "../../stats/repository.js";
import type { DailyCounts } from "../../tasks/repository.js";
import { DailyDomainError } from "../errors.js";
import type { DayRecord, NormalizedDailyTemplate } from "../repository.js";

export const DAILY_POINTS = 2;
export const DAILY_EXPERIENCE = 5;
export const DAILY_MOOD = 2;
export const ALL_DONE_POINTS = 2;
export const ALL_DONE_MOOD = 2;
export const MISS_MOOD_PER_ITEM = -2;
export const MISS_MOOD_DAILY_CAP = -6;
export const BACKFILL_MOOD_CAP = -10;
export const BACKFILL_MAX_DAYS = 30;
export const LEAVE_DAYS_LIMIT = 4;
export const UNDO_WINDOW_MS = 5 * 60 * 1000;
export const EXTENSION_MINUTES = 30;
export const MAX_EXTENSION_HOUR = 2;

const CLOCK_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const VALID_ATTRIBUTES = new Set<DailyAttribute>([
  "none",
  "mood",
  "health",
  "technique_knowledge",
  "technique_sport",
  "technique_other",
  "knowledge",
]);

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, Math.round(value)));
}

export function getUndoDeadline(day: Pick<DayRecord, "closedAt">): number {
  return day.closedAt ? Date.parse(day.closedAt) + UNDO_WINDOW_MS : Number.NEGATIVE_INFINITY;
}

export function timeBlockFor(windowStart: string | null): Task["timeBlock"] {
  if (!windowStart) {
    return "anytime";
  }

  const hour = Number(windowStart.slice(0, 2));

  if (hour >= 18) {
    return "evening";
  }

  if (hour >= 12) {
    return "afternoon";
  }

  if (hour >= 5) {
    return "morning";
  }

  return "anytime";
}

export function mergeGrants(entries: Array<[StatName, number]>): StatGrant[] {
  const merged = new Map<StatName, number>();

  for (const [stat, amount] of entries) {
    if (amount === 0) {
      continue;
    }

    merged.set(stat, (merged.get(stat) ?? 0) + amount);
  }

  return [...merged.entries()].map(([stat, amount]) => ({ stat, amount }));
}

export interface DayCloseSettlement {
  missedRequired: number;
  missMood: number;
  allDone: boolean;
  totalMood: number;
  allDonePoints: number;
  reasonLabel: string;
  note: string;
}

export function computeDayCloseSettlement(
  counts: DailyCounts,
  mode: DayMode,
  currentMood: number,
): DayCloseSettlement {
  const missedRequired = Math.max(0, counts.requiredTotal - counts.requiredCompleted);
  const reasonLabel = mode === "leave" ? "请假" : mode === "sick_leave" ? "病假" : "睡前未完成";
  const missMood = (mode === "sleep" || mode === "auto") && missedRequired > 0
    ? Math.max(MISS_MOOD_DAILY_CAP, missedRequired * MISS_MOOD_PER_ITEM)
    : 0;
  const allDone = counts.requiredTotal > 0 && counts.requiredCompleted === counts.requiredTotal;
  const allDoneMood = allDone ? ALL_DONE_MOOD : 0;
  const allDonePoints = allDone ? ALL_DONE_POINTS : 0;
  const moodAfter = clamp(currentMood + missMood + allDoneMood, 0, 100);
  const drift = mode === "auto" ? 0 : Math.round((60 - moodAfter) * 0.1);
  const totalMood = missMood + allDoneMood + drift;

  return {
    missedRequired,
    missMood,
    allDone,
    totalMood,
    allDonePoints,
    reasonLabel,
    note: allDone ? "日常全部完成" : `日常漏做 ${missedRequired} 项`,
  };
}

export function normalizeClock(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";

  if (!trimmed) {
    return null;
  }

  if (!CLOCK_PATTERN.test(trimmed)) {
    throw new DailyDomainError("DAILY_TEMPLATE_VALIDATION", "时间请使用 HH:MM 格式。", 422);
  }

  return trimmed;
}

export function normalizeMinutes(value: number | null): number | null {
  if (value === null) {
    return null;
  }

  if (!Number.isInteger(value) || value < 1 || value > 600) {
    throw new DailyDomainError("DAILY_TEMPLATE_VALIDATION", "目标时长需要在 1 到 600 分钟之间。", 422);
  }

  return value;
}

export function normalizeTemplateInput(
  input: Partial<DailyTaskTemplateCreateInput & DailyTaskTemplateUpdateInput>,
  defaultStartsOn: string,
  existing?: DailyTaskTemplate,
): NormalizedDailyTemplate {
  const title = String(input.title ?? existing?.title ?? "").trim();

  if (!title) {
    throw new DailyDomainError("DAILY_TEMPLATE_VALIDATION", "日常标题不能为空。", 422);
  }

  const windowStart = normalizeClock(
    input.windowStart !== undefined ? input.windowStart : existing?.windowStart ?? null,
  );
  const windowEnd = normalizeClock(
    input.windowEnd !== undefined ? input.windowEnd : existing?.windowEnd ?? null,
  );
  const attribute = (input.attribute ?? existing?.attribute ?? "none") as DailyAttribute;

  if (!VALID_ATTRIBUTES.has(attribute)) {
    throw new DailyDomainError("DAILY_TEMPLATE_VALIDATION", "属性类型无法识别。", 422);
  }

  const rawAmount = input.attributeAmount
    ?? existing?.attributeAmount
    ?? (attribute === "none" ? 0 : 1);
  const attributeAmount = attribute === "none" ? 0 : clamp(rawAmount, 0, 20);

  return {
    title,
    details: String(input.details ?? existing?.details ?? "").trim(),
    windowStart,
    windowEnd,
    targetMinutes: normalizeMinutes(
      input.targetMinutes !== undefined ? input.targetMinutes : existing?.targetMinutes ?? null,
    ),
    required: input.required ?? existing?.required ?? true,
    attribute,
    attributeAmount,
    instantReward: String(input.instantReward ?? existing?.instantReward ?? "").trim(),
    active: input.active ?? existing?.active ?? true,
    startsOn: existing?.startsOn ?? defaultStartsOn,
  };
}
