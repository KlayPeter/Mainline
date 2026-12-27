import { randomUUID } from "node:crypto";

import type {
  DailyTaskTemplate,
  DailyTaskTemplateCreateInput,
  DailyTaskTemplateUpdateInput,
} from "@mainline/contracts";

import type { TaskRepository } from "../../tasks/repository.js";
import { normalizeTemplateInput } from "../domain/day-rules.js";
import { DailyDomainError } from "../errors.js";
import type { DailyRepository } from "../repository.js";
import { getLocalDate } from "../time.js";

export class DailyTemplateService {
  constructor(
    private readonly repository: DailyRepository,
    private readonly taskRepository: TaskRepository,
    private readonly now: () => Date,
  ) {}

  listTemplates(): DailyTaskTemplate[] {
    return this.repository.listTemplates();
  }

  createTemplate(input: DailyTaskTemplateCreateInput): DailyTaskTemplate {
    const now = this.now();
    const template = normalizeTemplateInput(input, getLocalDate(now));

    return this.repository.createTemplate(randomUUID(), template, now.toISOString());
  }

  updateTemplate(id: string, input: DailyTaskTemplateUpdateInput): DailyTaskTemplate {
    const existing = this.repository.findTemplate(id);

    if (!existing) {
      throw new DailyDomainError("DAILY_TEMPLATE_NOT_FOUND", "没有找到这条日常。", 404);
    }

    const now = this.now();
    const today = getLocalDate(now);
    const template = normalizeTemplateInput(input, today, existing);
    const updated = this.repository.updateTemplate(id, template, now.toISOString());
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
}
