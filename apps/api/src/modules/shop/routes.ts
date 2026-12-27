import {
  ApiProblemSchema,
  ShopItemCreateInputSchema,
  ShopItemSchema,
  ShopItemUpdateInputSchema,
  ShopRedeemResponseSchema,
  ShopRedemptionSchema,
  ShopSnapshotSchema,
  TaskIdParamsSchema,
  type ShopItemCreateInput,
  type ShopItemUpdateInput,
} from "@mainline/contracts";
import type { FastifyInstance, FastifyReply } from "fastify";

import { ShopDomainError } from "./errors.js";
import type { ShopService } from "./service.js";

function sendShopError(error: unknown, reply: FastifyReply) {
  if (error instanceof ShopDomainError) {
    return reply.code(error.statusCode).send({ code: error.code, message: error.message });
  }

  throw error;
}

export async function registerShopRoutes(
  app: FastifyInstance,
  options: { service: ShopService },
): Promise<void> {
  app.get(
    "/shop",
    { schema: { response: { 200: ShopSnapshotSchema } } },
    async () => options.service.getSnapshot(),
  );

  app.post(
    "/shop/items",
    {
      schema: {
        body: ShopItemCreateInputSchema,
        response: { 201: ShopItemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return reply.code(201).send(options.service.createItem(request.body as ShopItemCreateInput));
      } catch (error) {
        return sendShopError(error, reply);
      }
    },
  );

  app.patch(
    "/shop/items/:id",
    {
      schema: {
        params: TaskIdParamsSchema,
        body: ShopItemUpdateInputSchema,
        response: { 200: ShopItemSchema, 404: ApiProblemSchema, 422: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params as { id: string };
        return options.service.updateItem(id, request.body as ShopItemUpdateInput);
      } catch (error) {
        return sendShopError(error, reply);
      }
    },
  );

  app.post(
    "/shop/items/:id/redeem",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: ShopRedeemResponseSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.redeemItem((request.params as { id: string }).id);
      } catch (error) {
        return sendShopError(error, reply);
      }
    },
  );

  app.post(
    "/shop/redemptions/:id/enjoy",
    {
      schema: {
        params: TaskIdParamsSchema,
        response: { 200: ShopRedemptionSchema, 404: ApiProblemSchema, 409: ApiProblemSchema },
      },
    },
    async (request, reply) => {
      try {
        return options.service.markEnjoyed((request.params as { id: string }).id);
      } catch (error) {
        return sendShopError(error, reply);
      }
    },
  );
}
