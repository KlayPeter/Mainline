import {
  ApiProblemSchema,
  ChapterCreateInputSchema,
  ChapterSchema,
  GoalArchiveInputSchema,
  GoalCreateInputSchema,
  GoalEditInputSchema,
  GoalMapResponseSchema,
  GoalProgressInputSchema,
  GoalSchema,
  TaskIdParamsSchema,
  type ChapterCreateInput,
  type DayState,
  type GoalArchiveInput,
  type GoalCreateInput,
  type GoalEditInput,
  type GoalProgressInput,
} from "@mainline/contracts";
import type { FastifyInstance, FastifyReply } from "fastify";

import { GoalDomainError } from "./errors.js";
import type { GoalService } from "./service.js";

interface GoalRoutesOptions {
  service: GoalService;
  getDayState(): DayState;
}
function sendError(error: unknown, reply: FastifyReply) {
  if (error instanceof GoalDomainError) return reply.code(error.statusCode).send({ code: error.code, message: error.message });
  throw error;
}

export async function registerGoalRoutes(app: FastifyInstance, options: GoalRoutesOptions): Promise<void> {
  app.get("/chapters", { schema: { response: { 200: GoalMapResponseSchema } } }, async () => options.service.list());
  app.post("/chapters", { schema: { body: ChapterCreateInputSchema, response: { 201: ChapterSchema, 422: ApiProblemSchema } } }, async (request, reply) => {
    try { return reply.code(201).send(options.service.createChapter(request.body as ChapterCreateInput)); } catch (error) { return sendError(error, reply); }
  });
  app.post("/goals", { schema: { body: GoalCreateInputSchema, response: { 201: GoalSchema, 404: ApiProblemSchema, 422: ApiProblemSchema } } }, async (request, reply) => {
    try { return reply.code(201).send(options.service.createGoal(request.body as GoalCreateInput)); } catch (error) { return sendError(error, reply); }
  });
  app.patch<{ Params: { id: string }; Body: GoalEditInput }>("/goals/:id", {
    schema: { params: TaskIdParamsSchema, body: GoalEditInputSchema, response: { 200: GoalSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema } },
  }, async (request, reply) => {
    try {
      return options.service.editGoal(request.params.id, request.body);
    } catch (error) {
      return sendError(error, reply);
    }
  });
  app.patch<{ Params: { id: string }; Body: GoalArchiveInput }>("/goals/:id/archive", {
    schema: { params: TaskIdParamsSchema, body: GoalArchiveInputSchema, response: { 200: GoalSchema, 404: ApiProblemSchema } },
  }, async (request, reply) => {
    try {
      return options.service.setArchived(request.params.id, request.body.archived);
    } catch (error) {
      return sendError(error, reply);
    }
  });
  app.post<{ Params: { id: string }; Body: GoalProgressInput }>("/goals/:id/progress", {
    schema: { params: TaskIdParamsSchema, body: GoalProgressInputSchema, response: { 200: GoalSchema, 404: ApiProblemSchema, 409: ApiProblemSchema } },
  }, async (request, reply) => {
    try {
      return options.service.updateProgress(request.params.id, request.body, options.getDayState().date);
    } catch (error) {
      return sendError(error, reply);
    }
  });
}
