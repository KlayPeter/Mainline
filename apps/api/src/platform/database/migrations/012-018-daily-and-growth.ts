import type { Migration } from "./types.js";

export const dailyAndGrowthMigrations: readonly Migration[] = [
  {
    id: "20261206_012_daily_task_templates",
    apply(database) {
      database.exec(`
        CREATE TABLE daily_task_templates (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          details TEXT NOT NULL,
          window_start TEXT,
          window_end TEXT,
          target_minutes INTEGER
            CHECK (target_minutes IS NULL OR target_minutes BETWEEN 1 AND 600),
          required INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0, 1)),
          attribute TEXT NOT NULL DEFAULT 'none' CHECK (attribute IN (
            'none',
            'mood',
            'health',
            'technique_knowledge',
            'technique_sport',
            'technique_other',
            'knowledge'
          )),
          attribute_amount INTEGER NOT NULL DEFAULT 0
            CHECK (attribute_amount BETWEEN 0 AND 20),
          instant_reward TEXT NOT NULL DEFAULT '',
          active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
          starts_on TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX daily_task_templates_by_active
        ON daily_task_templates (active, created_at);
      `);
    },
  },
  {
    id: "20261206_013_task_kinds",
    apply(database) {
      database.exec(`
        ALTER TABLE tasks ADD COLUMN kind TEXT NOT NULL DEFAULT 'side'
          CHECK (kind IN ('main', 'side', 'daily'));

        ALTER TABLE tasks ADD COLUMN template_id TEXT;

        ALTER TABLE tasks ADD COLUMN daily_required INTEGER NOT NULL DEFAULT 0
          CHECK (daily_required IN (0, 1));

        ALTER TABLE tasks ADD COLUMN attribute TEXT NOT NULL DEFAULT 'none'
          CHECK (attribute IN (
            'none',
            'mood',
            'health',
            'technique_knowledge',
            'technique_sport',
            'technique_other',
            'knowledge'
          ));

        ALTER TABLE tasks ADD COLUMN attribute_amount INTEGER NOT NULL DEFAULT 0
          CHECK (attribute_amount BETWEEN 0 AND 20);

        ALTER TABLE tasks ADD COLUMN instant_reward TEXT NOT NULL DEFAULT '';

        UPDATE tasks SET kind = 'main' WHERE lane = 'main';

        CREATE UNIQUE INDEX tasks_one_daily_instance_per_template_day
        ON tasks (template_id, scheduled_date)
        WHERE template_id IS NOT NULL;

        CREATE INDEX tasks_by_kind_and_date
        ON tasks (kind, scheduled_date);
      `);
    },
  },
  {
    id: "20261206_014_days",
    apply(database) {
      database.exec(`
        CREATE TABLE days (
          date TEXT PRIMARY KEY,
          close_due_at TEXT NOT NULL,
          extension_count INTEGER NOT NULL DEFAULT 0
            CHECK (extension_count BETWEEN 0 AND 10),
          closed_at TEXT,
          mode TEXT CHECK (mode IS NULL OR mode IN ('sleep', 'auto', 'leave', 'sick_leave')),
          leave_reason TEXT,
          required_total INTEGER,
          required_completed INTEGER,
          daily_total INTEGER,
          daily_completed INTEGER,
          created_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX days_by_closed_at
        ON days (closed_at, date);
      `);
    },
  },
  {
    id: "20261206_015_stat_ledger",
    apply(database) {
      database.exec(`
        CREATE TABLE stat_ledger (
          id TEXT PRIMARY KEY,
          source_type TEXT NOT NULL,
          source_id TEXT NOT NULL,
          stat TEXT NOT NULL CHECK (stat IN (
            'mood',
            'health',
            'technique_knowledge',
            'technique_sport',
            'technique_other',
            'knowledge',
            'experience',
            'points'
          )),
          amount INTEGER NOT NULL,
          note TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          UNIQUE (source_type, source_id, stat)
        ) STRICT;

        CREATE INDEX stat_ledger_by_stat
        ON stat_ledger (stat, created_at);
      `);
    },
  },
  {
    id: "20261223_016_avatar_outfit",
    apply(database) {
      database.exec(`
        ALTER TABLE onboarding_profile
        ADD COLUMN avatar_outfit TEXT NOT NULL DEFAULT 'black'
          CHECK (avatar_outfit IN ('black', 'orange'));
      `);
    },
  },
  {
    id: "20261223_017_goal_progress_events",
    apply(database) {
      database.exec(`
        ALTER TABLE goals ADD COLUMN archived_at TEXT;

        CREATE TABLE goal_progress_events (
          id INTEGER PRIMARY KEY,
          goal_id TEXT NOT NULL REFERENCES goals(id),
          before_value INTEGER NOT NULL CHECK (before_value BETWEEN 0 AND 1000000),
          after_value INTEGER NOT NULL CHECK (after_value BETWEEN 0 AND 1000000 AND after_value != before_value),
          date TEXT NOT NULL,
          created_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX goal_progress_events_by_date ON goal_progress_events (date, id);
        CREATE INDEX goal_progress_events_by_goal ON goal_progress_events (goal_id);
      `);
    },
  },
  {
    id: "20261223_018_review_next_step_task",
    apply(database) {
      database.exec("ALTER TABLE daily_reviews ADD COLUMN next_step_planned_at TEXT");
    },
  },
];
