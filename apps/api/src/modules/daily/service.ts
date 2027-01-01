import { randomUUID } from "node:crypto";

import type {
  DailyTaskTemplate,
  DailyTaskTemplateCreateInput,
  DailyTaskTemplateUpdateInput,
  DayCloseInput,
  DayMode,
  DayState,
  Task,
} from "@mainline/contracts";

import type { StatName } from "../stats/repository.js";
import { StatsRepository } from "../stats/repository.js";
import { TaskRepository } from "../tasks/repository.js";
import {
  BACKFILL_MAX_DAYS,
  BACKFILL_MOOD_CAP,
  computeDayCloseSettlement,
  DAILY_EXPERIENCE,
  DAILY_MOOD,
  DAILY_POINTS,
  EXTENSION_MINUTES,
  getUndoDeadline,
  LEAVE_DAYS_LIMIT,
  MAX_EXTENSION_HOUR,
  mergeGrants,
  timeBlockFor,
  UNDO_WINDOW_MS,
} from "./domain/day-rules.js";
import { DailyDomainError } from "./errors.js";
import { DailyRepository, type DayRecord } from "./repository.js";
import { DailyTemplateService } from "./services/daily-template-service.js";
import { addDays, getLocalDate, isDateOnly, isPast, localDateTimeIso, monthOf } from "./time.js";

export class DailyService {
  private readonly templateService: DailyTemplateService;

  constructor(
    private readonly repository: DailyRepository,
    private readonly taskRepository: TaskRepository,
    private readonly stats: StatsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.templateService = new DailyTemplateService(repository, taskRepository, this.now);
  }

  listTemplates(): DailyTaskTemplate[] {
    return this.templateService.listTemplates();
  }

  createTemplate(input: DailyTaskTemplateCreateInput): DailyTaskTemplate {
    return this.templateService.createTemplate(input);
  }

  updateTemplate(id: string, input: DailyTaskTemplateUpdateInput): DailyTaskTemplate {
    return this.templateService.updateTemplate(id, input);
  }

  deleteTemplate(id: string): void {
    this.templateService.deleteTemplate(id);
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

    return this.repository.transaction(() => {
      const settlement = computeDayCloseSettlement(counts, mode, this.stats.getMood());
      this.taskRepository.pauseRunningForDate(day.date, mode === "auto" ? day.closeDueAt : nowIso);
      this.taskRepository.markDailyMissed(day.date, settlement.reasonLabel, nowIso);

      if (settlement.totalMood !== 0 || settlement.allDonePoints !== 0) {
        this.stats.grant(
          "day_close",
          day.date,
          mergeGrants([
            ["mood", settlement.totalMood],
            ["points", settlement.allDonePoints],
          ]),
          { createdAt: nowIso, note: settlement.note },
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

      return settlement.missMood;
    });
  }

  private ensureInstances(date: string): void {
    const templates = this.repository
      .listTemplates()
      .filter((template) => template.active && template.startsOn <= date);

    if (templates.length === 0) {
      return;
    }

    const existingTemplateIds = this.taskRepository.listDailyTemplateIdsForDate(date);
    const missing = templates.filter((template) => !existingTemplateIds.has(template.id));

    if (missing.length === 0) {
      return;
    }

    this.repository.transaction(() => {
      const nowIso = this.now().toISOString();

      for (const template of missing) {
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
    });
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

  private assertDate(date: string): void {
    if (!isDateOnly(date)) {
      throw new DailyDomainError("DAILY_DATE_INVALID", "日期格式不正确。", 422);
    }
  }
}
