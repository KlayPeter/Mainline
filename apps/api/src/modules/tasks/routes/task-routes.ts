import {
  ApiProblemSchema,
  DayDateParamsSchema,
  NoContentSchema,
  TaskCarryoverInputSchema,
  TaskCarryoverResponseSchema,
  TaskCreateInputSchema,
  TaskDateQuerySchema,
  TaskIdParamsSchema,
  TaskInterruptionInputSchema,
  TaskListResponseSchema,
  TaskSchema,
  TaskUpdateInputSchema,
  type DayState,
  type TaskCarryoverInput,
  type TaskCreateInput,
  type TaskDateQuery,
  type TaskInterruptionInput,
  type TaskUpdateInput,
} from "@mainline/contracts";
import type { FastifyInstance } from "fastify";

import type { TaskService } from "../service.js";
import { sendTaskError } from "./error-reply.js";

export async function registerTaskCoreRoutes(
  app: FastifyInstance,
  options: { service: TaskService; getDayState: () => DayState },
): Promise<void> {
  app.get(
    "/tasks",
    {
      schema: {
        querystring: TaskDateQuerySchema,
        response: { 200: TaskListResponseSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        options.getDayState();
        return options.service.list(request.query as TaskDateQuery);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.get<{ Querystring: { date: string } }>(
    "/tasks/carryover",
    {
      schema: {
        querystring: DayDateParamsSchema,
        response: { 200: TaskCarryoverResponseSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.previewCarryover(request.query.date, options.getDayState());
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post<{ Body: TaskCarryoverInput }>(
    "/tasks/carryover",
    {
      schema: {
        body: TaskCarryoverInputSchema,
        response: { 200: TaskCarryoverResponseSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.carryover(request.body, options.getDayState());
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks",
    {
      schema: {
        body: TaskCreateInputSchema,
        response: { 201: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return reply.code(201).send(options.service.create(request.body as TaskCreateInput));
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.patch(
    "/tasks/:id",
    {
      schema: {
        params: TaskIdParamsSchema,
        body: TaskUpdateInputSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params as { id: string };
        return options.service.update(id, request.body as TaskUpdateInput);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/start",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.start((request.params as { id: string }).id);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/pause",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.pause((request.params as { id: string }).id);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/resume",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.resume((request.params as { id: string }).id);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/interrupt",
    {
      schema: {
        params: TaskIdParamsSchema,
        body: TaskInterruptionInputSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params as { id: string };
        return options.service.interrupt(id, request.body as TaskInterruptionInput);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.delete(
    "/tasks/:id",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 204: NoContentSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        options.service.delete((request.params as { id: string }).id);
        return reply.code(204).send();
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );
}
