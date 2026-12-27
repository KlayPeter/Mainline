import { randomUUID } from "node:crypto";

import type {
  AiInterruptionApplyInput,
  AiInterruptionApplyResponse,
  AiInterruptionProposal,
  AiInterruptionRequest,
  AiProposal,
  AiProposalListResponse,
  AiTaskPlanProposal,
  AiTaskPlanRequest,
  Task,
} from "@mainline/contracts";
import { isAiInterruptionContent, isAiTaskPlanContent } from "@mainline/contracts";

import { TaskDomainError } from "../tasks/errors.js";
import type { AiContextBuilder } from "./context-builder.js";
import { AiProposalError } from "./errors.js";
import type { AiPlanningProvider } from "./provider.js";
import { AiProposalRepository } from "./repository.js";

export type InterruptionTaskApplier = (
  taskId: string,
  input: AiInterruptionApplyInput,
  reason: string,
) => Task;

function normalizeTaskPlanRequest(request: AiTaskPlanRequest): AiTaskPlanRequest {
  const title = request.title.trim();

  if (!title) {
    throw new AiProposalError("AI_VALIDATION", "请先填写任务标题，再请求 AI 规划。", 422);
  }

  return { ...request, title, details: request.details.trim() };
}

function normalizeInterruptionRequest(request: AiInterruptionRequest): AiInterruptionRequest {
  const message = request.message.trim();

  if (!message) {
    throw new AiProposalError("AI_VALIDATION", "请先说明发生了什么现实中断。", 422);
  }

  return { ...request, message };
}

export class AiProposalService {
  constructor(
    private readonly repository: AiProposalRepository,
    private readonly provider: AiPlanningProvider,
    private readonly contextBuilder?: AiContextBuilder,
    private readonly applyTaskAdjustment?: InterruptionTaskApplier,
  ) {}

  async createTaskPlan(request: AiTaskPlanRequest): Promise<AiTaskPlanProposal> {
    const normalizedRequest = normalizeTaskPlanRequest(request);
    const context = this.contextBuilder?.build();
    const content = await this.provider.planTask(normalizedRequest, context);

    if (!isAiTaskPlanContent(content)) {
      throw new AiProposalError("AI_INVALID_RESPONSE", "AI 返回的任务建议不完整，请重新请求。", 502);
    }

    const now = new Date().toISOString();
    const proposal: AiTaskPlanProposal = {
      id: randomUUID(),
      kind: "task_plan",
      status: "pending",
      request: normalizedRequest,
      content,
      createdAt: now,
      resolvedAt: null,
    };

    return this.repository.create(proposal) as AiTaskPlanProposal;
  }

  async createInterruption(request: AiInterruptionRequest): Promise<AiInterruptionProposal> {
    const normalizedRequest = normalizeInterruptionRequest(request);
    const context = this.contextBuilder?.build(normalizedRequest.taskId);
    const content = await this.provider.adviseOnInterruption(normalizedRequest, context);

    if (!isAiInterruptionContent(content)) {
      throw new AiProposalError("AI_INVALID_RESPONSE", "AI 返回的中断建议不完整，请重新请求。", 502);
    }

    const now = new Date().toISOString();
    const proposal: AiInterruptionProposal = {
      id: randomUUID(),
      kind: "interruption",
      status: "pending",
      request: normalizedRequest,
      content,
      createdAt: now,
      resolvedAt: null,
    };

    return this.repository.create(proposal) as AiInterruptionProposal;
  }

  listPending(): AiProposalListResponse {
    return { proposals: this.repository.listPending() };
  }

  accept(id: string): AiProposal {
    return this.resolve(id, "accepted");
  }

  dismiss(id: string): AiProposal {
    return this.resolve(id, "dismissed");
  }

  applyInterruption(id: string, input: AiInterruptionApplyInput): AiInterruptionApplyResponse {
    const existing = this.repository.findById(id);

    if (!existing) {
      throw new AiProposalError("AI_PROPOSAL_NOT_FOUND", "没有找到这条 AI 提案。", 404);
    }

    if (existing.kind !== "interruption") {
      throw new AiProposalError("AI_PROPOSAL_CONFLICT", "只有现实中断建议可以直接应用到任务。", 409);
    }

    if (existing.status !== "pending") {
      throw new AiProposalError("AI_PROPOSAL_CONFLICT", "这条 AI 提案已经处理过了。", 409);
    }

    let updatedTask: Task | null = null;
    const taskId = existing.request.taskId;

    if (input.action !== "keep") {
      if (!taskId || !this.applyTaskAdjustment) {
        throw new AiProposalError("AI_PROPOSAL_CONFLICT", "这条中断建议没有关联可调整的任务。", 409);
      }

      try {
        updatedTask = this.applyTaskAdjustment(taskId, input, existing.request.message);
      } catch (error) {
        if (error instanceof TaskDomainError) {
          const code = error.code === "TASK_NOT_FOUND"
            ? "AI_PROPOSAL_NOT_FOUND"
            : error.code === "TASK_VALIDATION"
              ? "AI_VALIDATION"
              : "AI_PROPOSAL_CONFLICT";
          throw new AiProposalError(code, error.message, error.statusCode);
        }

        throw error;
      }
    }

    const resolved = this.repository.resolve(id, "accepted") as AiInterruptionProposal;
    return { proposal: resolved, task: updatedTask };
  }

  private resolve(id: string, status: "accepted" | "dismissed"): AiProposal {
    const proposal = this.repository.findById(id);

    if (!proposal) {
      throw new AiProposalError("AI_PROPOSAL_NOT_FOUND", "没有找到这条 AI 提案。", 404);
    }

    if (proposal.status !== "pending") {
      throw new AiProposalError("AI_PROPOSAL_CONFLICT", "这条 AI 提案已经处理过了。", 409);
    }

    return this.repository.resolve(id, status);
  }
}
