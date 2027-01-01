import {
  ApiProblemSchema,
  TaskEvidenceCreateInputSchema,
  TaskEvidenceListResponseSchema,
  TaskEvidenceSchema,
  TaskIdParamsSchema,
  type TaskEvidenceCreateInput,
} from "@mainline/contracts";
import type { FastifyInstance } from "fastify";

import type { TaskEvidenceService } from "../evidence-service.js";
import { sendTaskError } from "./error-reply.js";

export async function registerEvidenceRoutes(
  app: FastifyInstance,
  options: { evidenceService: TaskEvidenceService },
): Promise<void> {
  app.get(
    "/evidence",
    { schema: { response: { 200: TaskEvidenceListResponseSchema } } },
    async () => options.evidenceService.list(),
  );

  app.post(
    "/evidence",
    {
      bodyLimit: 8 * 1024 * 1024,
      schema: {
        body: TaskEvidenceCreateInputSchema,
        response: { 201: TaskEvidenceSchema, 404: ApiProblemSchema, 409: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return reply.code(201).send(options.evidenceService.create(request.body as TaskEvidenceCreateInput));
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );

  app.get(
    "/evidence/:id/file",
    { schema: { params: TaskIdParamsSchema, response: { 404: ApiProblemSchema } } },
    async (request, reply) => {
      try {
        const evidence = options.evidenceService.read((request.params as { id: string }).id);
        return reply
          .header("Cache-Control", "private, max-age=31536000, immutable")
          .type(evidence.mimeType)
          .send(evidence.content);
      } catch (error) {
        return sendTaskError(error, reply);
      }
    },
  );
}
