import {
  ApiProblemSchema,
  ProgressSnapshotSchema,
  TaskIdParamsSchema,
  TaskIncompleteInputSchema,
  TaskResultSubmissionInputSchema,
  TaskSchema,
  type TaskIncompleteInput,
  type TaskResultSubmissionInput,
} from "@mainline/contracts";
import type { FastifyInstance } from "fastify";

import type { TaskService } from "../service.js";
import { sendTaskError } from "./error-reply.js";

export async function registerTaskOutcomeRoutes(
  app: FastifyInstance,
  options: { service: TaskService },
): Promise<void> {
  app.get(
    "/progress",
    { schema: { response: { 200: ProgressSnapshotSchema } } },
    async () => options.service.getProgress(),
  );

  app.post(
    "/tasks/:id/complete",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.complete((request.params as { id: string }).id);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/submit-result",
    {
      schema: {
        params: TaskIdParamsSchema,
        body: TaskResultSubmissionInputSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params as { id: string };
        return options.service.submitResult(id, request.body as TaskResultSubmissionInput);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/confirm-result",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.confirmResult((request.params as { id: string }).id);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/mark-incomplete",
    {
      schema: {
        params: TaskIdParamsSchema,
        body: TaskIncompleteInputSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params as { id: string };
        return options.service.markIncomplete(id, request.body as TaskIncompleteInput);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/claim-reward",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.claimReward((request.params as { id: string }).id);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.post(
    "/tasks/:id/fulfill-penalty",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.fulfillPenalty((request.params as { id: string }).id);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );
}
