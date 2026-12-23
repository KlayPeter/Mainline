import {
  ApiProblemSchema,
  DailyReviewInputSchema,
  DailyReviewSchema,
  DayDateParamsSchema,
  ReviewListResponseSchema,
  TaskCreateInputSchema,
  TaskIdParamsSchema,
  TaskSchema,
  type DailyReviewInput,
  type TaskCreateInput,
} from "@mainline/contracts";
import type { FastifyInstance } from "fastify";

import { TaskDomainError } from "../tasks/errors.js";
import type { ReviewService } from "./service.js";

export async function registerReviewRoutes(app: FastifyInstance, options: { service: ReviewService }) {
  app.get<{ Querystring: { date?: string } }>(
    "/reviews",
    {
      schema: {
        querystring: { ...DayDateParamsSchema, required: [] },
        response: { 200: ReviewListResponseSchema },
      },
    },
    async (request) => options.service.list(request.query.date),
  );
  app.put("/reviews/:id", { schema: { params: TaskIdParamsSchema, body: DailyReviewInputSchema, response: { 200: DailyReviewSchema, 422: ApiProblemSchema } } }, async (request, reply) => {
    try { return options.service.save((request.params as { id: string }).id, request.body as DailyReviewInput); } catch { return reply.code(422).send({ code: "REVIEW_VALIDATION", message: "请填写真实的复盘日期。" }); }
  });

  app.post<{ Params: { date: string }; Body: TaskCreateInput }>(
    "/reviews/:date/next-step-task",
    {
      schema: {
        params: DayDateParamsSchema,
        body: TaskCreateInputSchema,
        response: { 201: TaskSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        const task = options.service.planNextStep(request.params.date, request.body);
        if (task === "already_planned") {
          return reply.code(409).send({ code: "REVIEW_NEXT_STEP_ALREADY_PLANNED", message: "这条复盘的下一步已安排为任务。" });
        }
        if (task === "unavailable") {
          return reply.code(404).send({ code: "REVIEW_NEXT_STEP_UNAVAILABLE", message: "这天的复盘没有可安排的下一步。" });
        }
        return reply.code(201).send(task);
      } catch (error) {
        if (error instanceof TaskDomainError) {
          return reply.code(error.statusCode).send({ code: error.code, message: error.message });
        }
        throw error;
      }
    },
  );
}
