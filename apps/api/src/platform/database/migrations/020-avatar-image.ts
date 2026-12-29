import type { Migration } from "./types.js";

export const avatarImageMigration: Migration = {
  id: "20261229_020_avatar_image",
  apply(database) {
    database.exec("ALTER TABLE onboarding_profile ADD COLUMN avatar_image TEXT CHECK(length(avatar_image) <= 350000)");
  },
};
