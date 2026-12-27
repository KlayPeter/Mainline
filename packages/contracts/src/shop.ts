import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

const ShopItemTitleSchema = Type.String({ minLength: 1, maxLength: 120 });
const ShopItemDescriptionSchema = Type.String({ maxLength: 400 });
const ShopCostPointsSchema = Type.Integer({ minimum: 1, maximum: 10_000 });

export const ShopRedemptionStatusSchema = Type.Union([
  Type.Literal("pending"),
  Type.Literal("enjoyed"),
]);

export const ShopItemSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
    title: ShopItemTitleSchema,
    description: ShopItemDescriptionSchema,
    costPoints: ShopCostPointsSchema,
    active: Type.Boolean(),
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const ShopItemCreateInputSchema = Type.Object(
  {
    title: ShopItemTitleSchema,
    description: Type.Optional(ShopItemDescriptionSchema),
    costPoints: ShopCostPointsSchema,
  },
  { additionalProperties: false },
);

export const ShopItemUpdateInputSchema = Type.Object(
  {
    title: Type.Optional(ShopItemTitleSchema),
    description: Type.Optional(ShopItemDescriptionSchema),
    costPoints: Type.Optional(ShopCostPointsSchema),
    active: Type.Optional(Type.Boolean()),
  },
  { additionalProperties: false, minProperties: 1 },
);

export const ShopRedemptionSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
    itemId: Type.String({ minLength: 1, maxLength: 64 }),
    itemTitle: ShopItemTitleSchema,
    costPoints: ShopCostPointsSchema,
    status: ShopRedemptionStatusSchema,
    redeemedAt: Type.String({ minLength: 1 }),
    enjoyedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  },
  { additionalProperties: false },
);

export const ShopSnapshotSchema = Type.Object(
  {
    points: Type.Integer({ minimum: 0 }),
    items: Type.Array(ShopItemSchema),
    redemptions: Type.Array(ShopRedemptionSchema),
  },
  { additionalProperties: false },
);

export const ShopRedeemResponseSchema = Type.Object(
  {
    points: Type.Integer({ minimum: 0 }),
    redemption: ShopRedemptionSchema,
  },
  { additionalProperties: false },
);

export type ShopRedemptionStatus = Static<typeof ShopRedemptionStatusSchema>;
export type ShopItem = Static<typeof ShopItemSchema>;
export type ShopItemCreateInput = Static<typeof ShopItemCreateInputSchema>;
export type ShopItemUpdateInput = Static<typeof ShopItemUpdateInputSchema>;
export type ShopRedemption = Static<typeof ShopRedemptionSchema>;
export type ShopSnapshot = Static<typeof ShopSnapshotSchema>;
export type ShopRedeemResponse = Static<typeof ShopRedeemResponseSchema>;

export function isShopItem(value: unknown): value is ShopItem {
  return Value.Check(ShopItemSchema, value);
}

export function isShopRedemption(value: unknown): value is ShopRedemption {
  return Value.Check(ShopRedemptionSchema, value);
}

export function isShopSnapshot(value: unknown): value is ShopSnapshot {
  return Value.Check(ShopSnapshotSchema, value);
}

export function isShopRedeemResponse(value: unknown): value is ShopRedeemResponse {
  return Value.Check(ShopRedeemResponseSchema, value);
}
