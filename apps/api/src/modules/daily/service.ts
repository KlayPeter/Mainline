import { randomUUID } from "node:crypto";

import type {
  DailyAttribute,
  DailyTaskTemplate,
  DailyTaskTemplateCreateInput,
  DailyTaskTemplateUpdateInput,
  DayCloseInput,
  DayMode,
  DayState,
  Task,
} from "@mainline/contracts";

import { DailyDomainError } from "./errors.js";
import { DailyRepository, type DayRecord } from "./repository.js";
import {
  addDays,
  getLocalDate,
  isDateOnly,
  isPast,
  localDateTimeIso,
  monthOf,
} from "./time.js";
import type { StatGrant, StatName } from "../stats/repository.js";
import { StatsRepository } from "../stats/repository.js";
import { TaskRepository } from "../tasks/repository.js";

const DAILY_POINTS = 2;
const DAILY_EXPERIENCE = 5;
const DAILY_MOOD = 2;
const ALL_DONE_POINTS = 2;
const ALL_DONE_MOOD = 2;
const MISS_MOOD_PER_ITEM = -2;
const MISS_MOOD_DAILY_CAP = -6;
const BACKFILL_MOOD_CAP = -10;
const BACKFILL_MAX_DAYS = 30;
const LEAVE_DAYS_LIMIT = 4;
const UNDO_WINDOW_MS = 5 * 60 * 1000;
const EXTENSION_MINUTES = 30;
const MAX_EXTENSION_HOUR = 2;

const CLOCK_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, Math.round(value)));
}

function getUndoDeadline(day: DayRecord): number {
  return day.closedAt ? Date.parse(day.closedAt) + UNDO_WINDOW_MS : Number.NEGATIVE_INFINITY;
}

function timeBlockFor(windowStart: string | null): Task["timeBlock"] {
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

function mergeGrants(entries: Array<[StatName, number]>): StatGrant[] {
  const merged = new Map<StatName, number>();

  for (const [stat, amount] of entries) {
    if (amount === 0) {
      continue;
    }

    merged.set(stat, (merged.get(stat) ?? 0) + amount);
  }

  return [...merged.entries()].map(([stat, amount]) => ({ stat, amount }));
}

export class DailyService {
  constructor(
    private readonly repository: DailyRepository,
    private readonly taskRepository: TaskRepository,
    private readonly stats: StatsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  listTemplates(): DailyTaskTemplate[] {
    return this.repository.listTemplates();
  }

  createTemplate(input: DailyTaskTemplateCreateInput): DailyTaskTemplate {
    const now = this.now();
    const template = this.normalizeTemplate(input);

    return this.repository.createTemplate(randomUUID(), template, now.toISOString());
  }

  updateTemplate(id: string, input: DailyTaskTemplateUpdateInput): DailyTaskTemplate {
    const existing = this.repository.findTemplate(id);

    if (!existing) {
      throw new DailyDomainError("DAILY_TEMPLATE_NOT_FOUND", "没有找到这条日常。", 404);
    }

    const now = this.now();
    const template = this.normalizeTemplate(input, existing);
    const updated = this.repository.updateTemplate(id, template, now.toISOString());
    const today = getLocalDate(now);
    const day = this.repository.findDay(today);

    if (day && !day.closedAt) {
      this.taskRepository.updatePlannedDaily(
        id,
        today,
        {
          title: updated.title,
          details: updated.details,
          required: updated.required,
          attribute: updated.attribute,
          attributeAmount: updated.attributeAmount,
          instantReward: updated.instantReward,
        },
        now.toISOString(),
      );
    }

    return updated;
  }

  deleteTemplate(id: string): void {
    const existing = this.repository.findTemplate(id);

    if (!existing) {
      throw new DailyDomainError("DAILY_TEMPLATE_NOT_FOUND", "没有找到这条日常。", 404);
    }

    this.repository.deactivateTemplate(id, this.now().toISOString());
  }

  getDayState(): DayState {
    return this.buildState(this.ensureActiveDay());
  }

  completeTask(id: string): Task {
    const now = this.now();
    const day = this.ensureActiveDay(now);
    const task = this.taskRepository.findById(id);

    if (!task || task.kind !== "daily") {
      throw new DailyDomainError("DAILY_TASK_NOT_FOUND", "没有找到这条日常任务。", 404);
    }

    if (task.status === "completed") {
      return task;
    }

    if (task.status !== "planned") {
      throw new DailyDomainError("DAILY_TASK_CONFLICT", "这条日常已经结算，不能再勾选。", 409);
    }

    if (day.closedAt || task.scheduledDate !== day.date) {
      throw new DailyDomainError("DAILY_DAY_CLOSED", "这一天的日常已经结算了。", 409);
    }

    const nowIso = now.toISOString();

    return this.repository.transaction(() => {
      const completed = this.taskRepository.complete(id, nowIso, DAILY_EXPERIENCE, task.focusSeconds);
      const grants: Array<[StatName, number]> = [
        ["points", DAILY_POINTS],
        ["mood", DAILY_MOOD],
      ];

      if (task.attribute !== "none" && task.attributeAmount > 0) {
        grants.push([task.attribute as StatName, task.attributeAmount]);
      }

      this.stats.grant("daily_task", id, mergeGrants(grants), {
        createdAt: nowIso,
        note: task.title,
      });

      return completed;
    });
  }

  extendDay(date: string): DayState {
    this.assertDate(date);
    const state = this.getDayState();

    if (state.date !== date) {
      throw new DailyDomainError("DAILY_DAY_CONFLICT", "只能延后当前正在进行的这一天。", 409);
    }

    if (state.closed) {
      throw new DailyDomainError("DAILY_DAY_CLOSED", "这一天已经结算了。", 409);
    }

    const day = this.repository.findDay(date)!;
    const currentDue = Date.parse(day.closeDueAt);
    const latestDue = Date.parse(localDateTimeIso(date, 1, MAX_EXTENSION_HOUR, 0));

    if (currentDue >= latestDue) {
      throw new DailyDomainError("DAILY_DAY_MAX_EXTENSION", "已经延到最晚 02:00 了。", 409);
    }

    const nextDue = Math.min(currentDue + EXTENSION_MINUTES * 60 * 1000, latestDue);
    this.repository.extendDay(date, new Date(nextDue).toISOString(), day.extensionCount + 1);

    return this.buildState(this.repository.findDay(date)!);
  }

  closeDay(date: string, input: DayCloseInput): DayState {
    this.assertDate(date);
    const state = this.getDayState();

    if (state.date !== date) {
      throw new DailyDomainError("DAILY_DAY_CONFLICT", "只能结算当前正在进行的这一天。", 409);
    }

    if (state.closed) {
      throw new DailyDomainError("DAILY_DAY_CLOSED", "这一天已经结算了。", 409);
    }

    const reason = input.reason?.trim() ?? "";

    if ((input.mode === "leave" || input.mode === "sick_leave") && !reason) {
      throw new DailyDomainError("DAILY_LEAVE_REASON_REQUIRED", "请假或病假需要写一句原因。", 422);
    }

    if (input.mode === "leave" && state.leaveDaysUsed >= LEAVE_DAYS_LIMIT) {
      throw new DailyDomainError("DAILY_LEAVE_LIMIT", "本月请假额度已经用完了。", 409);
    }

    const day = this.repository.findDay(date)!;
    this.closeDayInternal(day, input.mode, reason);

    return this.buildState(this.repository.findDay(date)!);
  }

  undoDay(date: string): DayState {
    this.assertDate(date);
    const day = this.repository.findDay(date);

    if (!day?.closedAt) {
      throw new DailyDomainError("DAILY_DAY_OPEN", "这一天还没有结算，不能撤销。", 409);
    }

    const latest = this.repository.latestDay();

    if (latest?.date !== date) {
      throw new DailyDomainError("DAILY_DAY_CONFLICT", "只能撤销最近一次结算。", 409);
    }

    const now = this.now();

    if (now.getTime() > getUndoDeadline(day)) {
      throw new DailyDomainError("DAILY_UNDO_EXPIRED", "已经超过 5 分钟，不能撤销了。", 409);
    }

    const nowIso = now.toISOString();
    const closeDueAt = new Date(Math.max(Date.parse(day.closeDueAt), now.getTime() + UNDO_WINDOW_MS)).toISOString();

    return this.repository.transaction(() => {
      this.taskRepository.revertDailyMissed(date, nowIso);
      this.stats.deleteBySource("day_close", date);
      this.repository.reopenDay(date, closeDueAt);

      return this.buildState(this.repository.findDay(date)!);
    });
  }

  private ensureActiveDay(now = this.now()): DayRecord {
    const nowIso = now.toISOString();
    const today = getLocalDate(now);
    let latest = this.repository.latestDay();

    if (!latest) {
      latest = this.repository.createDay(today, localDateTimeIso(today, 1), nowIso);
      this.ensureInstances(today);
      return latest;
    }

    if (latest.mode !== "auto" && now.getTime() <= getUndoDeadline(latest)) {
      return latest;
    }

    let totalMissMood = 0;

    if (!latest.closedAt) {
      if (!isPast(latest.closeDueAt, now)) {
        this.ensureInstances(latest.date);
        return latest;
      }

      this.ensureInstances(latest.date);
      totalMissMood += this.closeDayInternal(latest, "auto");
      latest = this.repository.latestDay()!;
    }

    if (latest.date >= today) {
      return latest;
    }

    const earliestBackfill = addDays(today, -BACKFILL_MAX_DAYS);
    let cursor = addDays(latest.date, 1);

    if (cursor < earliestBackfill) {
      cursor = earliestBackfill;
    }

    while (cursor < today) {
      const day = this.repository.findDay(cursor)
        ?? this.repository.createDay(cursor, localDateTimeIso(cursor, 1), nowIso);

      this.ensureInstances(cursor);
      totalMissMood += this.closeDayInternal(day, "auto");
      cursor = addDays(cursor, 1);
    }

    if (totalMissMood < BACKFILL_MOOD_CAP) {
      this.stats.grant(
        "backfill_cap",
        today,
        [{ stat: "mood", amount: BACKFILL_MOOD_CAP - totalMissMood }],
        { createdAt: nowIso, note: "多日未打开时的心情扣分封顶" },
      );
    }

    const todayDay = this.repository.findDay(today)
      ?? this.repository.createDay(today, localDateTimeIso(today, 1), nowIso);

    this.ensureInstances(today);

    return todayDay;
  }

  private closeDayInternal(day: DayRecord, mode: DayMode, reason = ""): number {
    const now = this.now();
    const nowIso = now.toISOString();
    const counts = this.taskRepository.countDaily(day.date);
    const missedRequired = Math.max(0, counts.requiredTotal - counts.requiredCompleted);
    const reasonLabel = mode === "leave" ? "请假" : mode === "sick_leave" ? "病假" : "睡前未完成";

    return this.repository.transaction(() => {
      this.taskRepository.pauseRunningForDate(day.date, mode === "auto" ? day.closeDueAt : nowIso);
      this.taskRepository.markDailyMissed(day.date, reasonLabel, nowIso);

      const missMood = mode === "sleep" || mode === "auto"
        ? Math.max(MISS_MOOD_DAILY_CAP, missedRequired * MISS_MOOD_PER_ITEM)
        : 0;
      const allDone = counts.requiredTotal > 0 && counts.requiredCompleted === counts.requiredTotal;
      const allDoneMood = allDone ? ALL_DONE_MOOD : 0;
      const allDonePoints = allDone ? ALL_DONE_POINTS : 0;
      const moodAfter = clamp(this.stats.getMood() + missMood + allDoneMood, 0, 100);
      const drift = mode === "auto" ? 0 : Math.round((60 - moodAfter) * 0.1);
      const totalMood = missMood + allDoneMood + drift;

      if (totalMood !== 0 || allDonePoints !== 0) {
        this.stats.grant(
          "day_close",
          day.date,
          mergeGrants([
            ["mood", totalMood],
            ["points", allDonePoints],
          ]),
          {
            createdAt: nowIso,
            note: allDone ? "日常全部完成" : `日常漏做 ${missedRequired} 项`,
          },
        );
      }

      this.repository.closeDay(day.date, {
        date: day.date,
        mode,
        closedAt: nowIso,
        leaveReason: reason.trim() || null,
        requiredTotal: counts.requiredTotal,
        requiredCompleted: counts.requiredCompleted,
        dailyTotal: counts.total,
        dailyCompleted: counts.completed,
      });

      return missMood;
    });
  }

  private ensureInstances(date: string): void {
    const templates = this.repository
      .listTemplates()
      .filter((template) => template.active && template.startsOn <= date);

    for (const template of templates) {
      if (this.taskRepository.findDailyInstance(template.id, date)) {
        continue;
      }

      const nowIso = this.now().toISOString();

      this.taskRepository.createDaily({
        id: randomUUID(),
        title: template.title,
        details: template.details,
        templateId: template.id,
        scheduledDate: date,
        timeBlock: timeBlockFor(template.windowStart),
        required: template.required,
        attribute: template.attribute,
        attributeAmount: template.attributeAmount,
        instantReward: template.instantReward,
        experienceReward: DAILY_EXPERIENCE,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  private buildState(day: DayRecord): DayState {
    const counts = this.taskRepository.countDaily(day.date);
    const latest = this.repository.latestDay();
    const undoDeadline = getUndoDeadline(day);
    const canUndo = latest?.date === day.date && this.now().getTime() <= undoDeadline;
    const refreshAt = canUndo
      ? new Date(undoDeadline).toISOString()
      : day.closedAt ? localDateTimeIso(day.date, 1) : day.closeDueAt;

    return {
      date: day.date,
      closed: Boolean(day.closedAt),
      closeDueAt: day.closeDueAt,
      refreshAt,
      extensionCount: day.extensionCount,
      mode: day.mode,
      leaveReason: day.leaveReason,
      requiredTotal: counts.requiredTotal,
      requiredCompleted: counts.requiredCompleted,
      dailyTotal: counts.total,
      dailyCompleted: counts.completed,
      canUndo,
      mood: this.stats.getMood(),
      leaveDaysUsed: this.repository.countLeaveDays(monthOf(day.date)),
      leaveDaysLimit: LEAVE_DAYS_LIMIT,
    };
  }

  private normalizeTemplate(
    input: Partial<DailyTaskTemplateCreateInput & DailyTaskTemplateUpdateInput>,
    existing?: DailyTaskTemplate,
  ) {
    const title = String(input.title ?? existing?.title ?? "").trim();

    if (!title) {
      throw new DailyDomainError("DAILY_TEMPLATE_VALIDATION", "日常标题不能为空。", 422);
    }

    const windowStart = this.normalizeClock(
      input.windowStart !== undefined ? input.windowStart : existing?.windowStart ?? null,
    );
    const windowEnd = this.normalizeClock(
      input.windowEnd !== undefined ? input.windowEnd : existing?.windowEnd ?? null,
    );
    const attribute = (input.attribute ?? existing?.attribute ?? "none") as DailyAttribute;

    if (attribute === "none") {
      // keep no attribute
    } else if (!["mood", "health", "technique_knowledge", "technique_sport", "technique_other", "knowledge"].includes(attribute)) {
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
      targetMinutes: this.normalizeMinutes(
        input.targetMinutes !== undefined ? input.targetMinutes : existing?.targetMinutes ?? null,
      ),
      required: input.required ?? existing?.required ?? true,
      attribute,
      attributeAmount,
      instantReward: String(input.instantReward ?? existing?.instantReward ?? "").trim(),
      active: input.active ?? existing?.active ?? true,
      startsOn: existing?.startsOn ?? getLocalDate(this.now()),
    };
  }

  private normalizeClock(value: string | null): string | null {
    const trimmed = value?.trim() ?? "";

    if (!trimmed) {
      return null;
    }

    if (!CLOCK_PATTERN.test(trimmed)) {
      throw new DailyDomainError("DAILY_TEMPLATE_VALIDATION", "时间请使用 HH:MM 格式。", 422);
    }

    return trimmed;
  }

  private normalizeMinutes(value: number | null): number | null {
    if (value === null) {
      return null;
    }

    if (!Number.isInteger(value) || value < 1 || value > 600) {
      throw new DailyDomainError("DAILY_TEMPLATE_VALIDATION", "目标时长需要在 1 到 600 分钟之间。", 422);
    }

    return value;
  }

  private assertDate(date: string): void {
    if (!isDateOnly(date)) {
      throw new DailyDomainError("DAILY_DATE_INVALID", "日期格式不正确。", 422);
    }
  }
}
