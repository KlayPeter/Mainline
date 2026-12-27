import { Type, type Static } from "typebox";

export const DateOnlySchema = Type.String({ pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" });
export const ClockTimeSchema = Type.String({ pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" });
export const TaskTitleSchema = Type.String({ minLength: 1, maxLength: 120 });
export const TaskDetailsSchema = Type.String({ maxLength: 1000 });
export const EvidenceFilenameSchema = Type.String({ minLength: 1, maxLength: 180 });
export const EvidenceDataSchema = Type.String({ minLength: 4, maxLength: 7_000_000 });

export const DailyAttributeSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("mood"),
  Type.Literal("health"),
  Type.Literal("technique_knowledge"),
  Type.Literal("technique_sport"),
  Type.Literal("technique_other"),
  Type.Literal("knowledge"),
]);

export const TaskIdParamsSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
  },
  { additionalProperties: false },
);

export const ApiProblemSchema = Type.Object(
  {
    code: Type.String({ minLength: 1 }),
    message: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const NoContentSchema = Type.Null();

export type DailyAttribute = Static<typeof DailyAttributeSchema>;
export type ApiProblem = Static<typeof ApiProblemSchema>;
