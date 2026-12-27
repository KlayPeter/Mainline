import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import { DateOnlySchema } from "./common.js";

const ReviewTextSchema = Type.String({ maxLength: 1500 });

export const DailyReviewSchema = Type.Object(
  {
    date: DateOnlySchema,
    progress: ReviewTextSchema,
    obstacles: ReviewTextSchema,
    nextStep: ReviewTextSchema,
    nextStepPlannedAt: Type.Optional(Type.Union([Type.String({ minLength: 1 }), Type.Null()])),
    keepAsMemory: Type.Boolean(),
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const DailyReviewInputSchema = Type.Object(
  {
    progress: ReviewTextSchema,
    obstacles: ReviewTextSchema,
    nextStep: ReviewTextSchema,
    keepAsMemory: Type.Boolean(),
  },
  { additionalProperties: false },
);

export const ReviewListResponseSchema = Type.Object(
  { reviews: Type.Array(DailyReviewSchema) },
  { additionalProperties: false },
);

export type DailyReview = Static<typeof DailyReviewSchema>;
export type DailyReviewInput = Static<typeof DailyReviewInputSchema>;
export type ReviewListResponse = Static<typeof ReviewListResponseSchema>;

export function isDailyReview(value: unknown): value is DailyReview {
  return Value.Check(DailyReviewSchema, value);
}

export function isReviewListResponse(value: unknown): value is ReviewListResponse {
  return Value.Check(ReviewListResponseSchema, value);
}
