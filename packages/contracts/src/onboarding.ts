import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import { DateOnlySchema } from "./common.js";

const LifeStateTitleSchema = Type.String({ maxLength: 80 });
const LifeStateDescriptionSchema = Type.String({ maxLength: 600 });
const OnboardingNotesSchema = Type.String({ maxLength: 1_000 });

export const AvatarOutfitSchema = Type.Union([Type.Literal("black"), Type.Literal("orange")]);

export const AvatarOutfitUpdateInputSchema = Type.Object(
  { outfit: AvatarOutfitSchema },
  { additionalProperties: false },
);

const AvatarImageSchema = Type.Union([
  Type.Null(),
  Type.String({ maxLength: 350_000, pattern: "^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$" }),
]);

export const AvatarImageUpdateInputSchema = Type.Object(
  { image: AvatarImageSchema },
  { additionalProperties: false },
);
export type AvatarImageUpdateInput = Static<typeof AvatarImageUpdateInputSchema>;

export const OnboardingProfileSchema = Type.Object(
  {
    completed: Type.Boolean(),
    lifeStateTitle: LifeStateTitleSchema,
    lifeStateDescription: LifeStateDescriptionSchema,
    lifeStateStartedOn: Type.Union([DateOnlySchema, Type.Null()]),
    lifeStateEndsOn: Type.Union([DateOnlySchema, Type.Null()]),
    currentContext: OnboardingNotesSchema,
    timeConstraints: OnboardingNotesSchema,
    interruptionPatterns: OnboardingNotesSchema,
    rewardPreferences: OnboardingNotesSchema,
    penaltyPreferences: OnboardingNotesSchema,
    capabilityFocus: OnboardingNotesSchema,
    avatarOutfit: AvatarOutfitSchema,
    avatarImage: Type.Optional(AvatarImageSchema),
    completedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const OnboardingProfileUpdateInputSchema = Type.Object(
  {
    lifeStateTitle: LifeStateTitleSchema,
    lifeStateDescription: LifeStateDescriptionSchema,
    lifeStateStartedOn: Type.Optional(DateOnlySchema),
    lifeStateEndsOn: Type.Optional(DateOnlySchema),
    currentContext: OnboardingNotesSchema,
    timeConstraints: OnboardingNotesSchema,
    interruptionPatterns: OnboardingNotesSchema,
    rewardPreferences: OnboardingNotesSchema,
    penaltyPreferences: OnboardingNotesSchema,
    capabilityFocus: OnboardingNotesSchema,
  },
  { additionalProperties: false },
);

export type AvatarOutfit = Static<typeof AvatarOutfitSchema>;
export type AvatarOutfitUpdateInput = Static<typeof AvatarOutfitUpdateInputSchema>;
export type OnboardingProfile = Static<typeof OnboardingProfileSchema>;
export type OnboardingProfileUpdateInput = Static<typeof OnboardingProfileUpdateInputSchema>;

export function isOnboardingProfile(value: unknown): value is OnboardingProfile {
  return Value.Check(OnboardingProfileSchema, value);
}
