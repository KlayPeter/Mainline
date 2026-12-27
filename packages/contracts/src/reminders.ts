import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

const ReminderTimeSchema = Type.String({ pattern: "^[0-2][0-9]:[0-5][0-9]$" });

export const DailyReminderSchema = Type.Object(
  {
    enabled: Type.Boolean(),
    time: ReminderTimeSchema,
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const DailyReminderUpdateInputSchema = Type.Object(
  {
    enabled: Type.Boolean(),
    time: ReminderTimeSchema,
  },
  { additionalProperties: false },
);

export type DailyReminder = Static<typeof DailyReminderSchema>;
export type DailyReminderUpdateInput = Static<typeof DailyReminderUpdateInputSchema>;

export function isDailyReminder(value: unknown): value is DailyReminder {
  return Value.Check(DailyReminderSchema, value);
}
