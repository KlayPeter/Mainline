import type { Migration } from "./types.js";

export const performanceIndexesMigration: Migration = {
  id: "20270101_021_performance_indexes",
  apply(database) {
    database.exec(`
      CREATE INDEX tasks_completed_experience
      ON tasks (experience_granted)
      WHERE status = 'completed';

      CREATE INDEX tasks_open_non_daily_by_date
      ON tasks (scheduled_date DESC)
      WHERE kind != 'daily'
        AND status IN ('planned', 'in_progress', 'paused', 'interrupted', 'pending_resolution');

      CREATE INDEX tasks_main_non_daily_by_date
      ON tasks (scheduled_date DESC, completed_at)
      WHERE lane = 'main' AND kind != 'daily';
    `);
  },
};
