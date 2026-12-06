import {
  ApiProblemSchema,
  DailyTaskTemplateCreateInputSchema,
  DailyTaskTemplateListResponseSchema,
  DailyTaskTemplateSchema,
  DailyTaskTemplateUpdateInputSchema,
  DayCloseInputSchema,
  DayDateParamsSchema,
  DayStateSchema,
  NoContentSchema,
  TaskIdParamsSchema,
  TaskSchema,
  type DailyTaskTemplateCreateInput,
  type DailyTaskTemplateUpdateInput,
  type DayCloseInput,
} from "@mainline/contracts";
import type { FastifyInstance, FastifyReply } from "fastify";

import { DailyDomainError } from "./errors.js";
import type { DailyService } from "./service.js";

function sendDailyError(error: unknown, reply: FastifyReply) {
  if (error instanceof DailyDomainError) {
    return reply.code(error.statusCode).send({ code: error.code, message: error.message });
  }

  throw error;
}

export async function registerDailyRoutes(
  app: FastifyInstance,
  options: { service: DailyService },
): Promise<void> {
  app.get(
    "/daily-templates",
    { schema: { response: { 200: DailyTaskTemplateListResponseSchema } } },
    async () => ({ templates: options.service.listTemplates() }),
  );

  app.post(
    "/daily-templates",
    {
      schema: {
        body: DailyTaskTemplateCreateInputSchema,
        response: { 201: DailyTaskTemplateSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return reply
          .code(201)
          .send(options.service.createTemplate(request.body as DailyTaskTemplateCreateInput));
      } catch (error) {
        return sendDailyError(error, reply);
      }
    },
  );

  app.patch(
    "/daily-templates/:id",
    {
      schema: {
        params: TaskIdParamsSchema,
        body: DailyTaskTemplateUpdateInputSchema,
        response: {
          200: DailyTaskTemplateSchema,
          404: ApiProblemSchema,
          422: ApiProblemSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params as { id: string };
        return options.service.updateTemplate(id, request.body as DailyTaskTemplateUpdateInput);
      } catch (error) {
        return sendDailyError(error, reply);
      }
    },
  );

  app.delete(
    "/daily-templates/:id",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 204: NoContentSchema, 404: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        options.service.deleteTemplate((request.params as { id: string }).id);
        return reply.code(204).send();
      } catch (error) {
        return sendDailyError(error, reply);
      }
    },
  );

  app.get(
    "/days/state",
    { schema: { response: { 200: DayStateSchema } } },
    async () => options.service.getDayState(),
  );

  app.post(
    "/days/:date/extend",
    {
      schema: {
        params: DayDateParamsSchema,
        response: { 200: DayStateSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.extendDay((request.params as { date: string }).date);
      } catch (error) {
        return sendDailyError(error, reply);
      }
    },
  );

  app.post(
    "/days/:date/close",
    {
      schema: {
        params: DayDateParamsSchema,
        body: DayCloseInputSchema,
        response: {
          200: DayStateSchema,
          409: ApiProblemSchema,
          422: ApiProblemSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const { date } = request.params as { date: string };
        return options.service.closeDay(date, request.body as DayCloseInput);
      } catch (error) {
        return sendDailyError(error, reply);
      }
    },
  );

  app.post(
    "/days/:date/undo",
    {
      schema: {
        params: DayDateParamsSchema,
        response: { 200: DayStateSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.undoDay((request.params as { date: string }).date);
      } catch (error) {
        return sendDailyError(error, reply);
      }
    },
  );

  app.post(
    "/daily-tasks/:id/complete",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.completeTask((request.params as { id: string }).id);
      } catch (error) {
        return sendDailyError(error, reply);
      }
    },
  );
}
