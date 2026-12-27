import type { FastifyReply } from "fastify";

import { TaskDomainError } from "../errors.js";

export function sendTaskError(error: unknown, reply: FastifyReply) {
  if (error instanceof TaskDomainError) {
    return reply.code(error.statusCode).send({ code: error.code, message: error.message });
  }

  throw error;
}
