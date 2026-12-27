import type { DatabaseSync } from "node:sqlite";

import type { DailyTaskTemplate } from "@mainline/contracts";

import { DayRepository, type DayCloseResult, type DayRecord } from "./repositories/day-repository.js";
import { DailyTemplateRepository, type NormalizedDailyTemplate } from "./repositories/template-repository.js";

export type { DayCloseResult, DayRecord, NormalizedDailyTemplate };

export class DailyRepository {
  private readonly templates: DailyTemplateRepository;
  private readonly days: DayRepository;

  constructor(private readonly database: DatabaseSync) {
    this.templates = new DailyTemplateRepository(database);
    this.days = new DayRepository(database);
  }

  transaction<T>(work: () => T): T {
    this.database.exec("BEGIN IMMEDIATE");

    try {
      const result = work();
      this.database.exec("COMMIT");
      return result;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  listTemplates(): DailyTaskTemplate[] {
    return this.templates.listTemplates();
  }

  findTemplate(id: string): DailyTaskTemplate | undefined {
    return this.templates.findTemplate(id);
  }

  createTemplate(id: string, template: NormalizedDailyTemplate, createdAt: string): DailyTaskTemplate {
    return this.templates.createTemplate(id, template, createdAt);
  }

  updateTemplate(id: string, template: NormalizedDailyTemplate, updatedAt: string): DailyTaskTemplate {
    return this.templates.updateTemplate(id, template, updatedAt);
  }

  deactivateTemplate(id: string, updatedAt: string): void {
    this.templates.deactivateTemplate(id, updatedAt);
  }

  findDay(date: string): DayRecord | undefined {
    return this.days.findDay(date);
  }

  latestDay(): DayRecord | undefined {
    return this.days.latestDay();
  }

  createDay(date: string, closeDueAt: string, createdAt: string): DayRecord {
    return this.days.createDay(date, closeDueAt, createdAt);
  }

  extendDay(date: string, closeDueAt: string, extensionCount: number): void {
    this.days.extendDay(date, closeDueAt, extensionCount);
  }

  closeDay(date: string, result: DayCloseResult): void {
    this.days.closeDay(date, result);
  }

  reopenDay(date: string, closeDueAt: string): void {
    this.days.reopenDay(date, closeDueAt);
  }

  countLeaveDays(month: string): number {
    return this.days.countLeaveDays(month);
  }
}
