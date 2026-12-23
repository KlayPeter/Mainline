import type { DatabaseSync } from "node:sqlite";

interface Migration {
  id: string;
  apply(database: DatabaseSync): void;
}

const migrations: readonly Migration[] = [
  {
    id: "20260814_001_local_installation",
    apply(database) {
      database.exec(`
        CREATE TABLE local_installation (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          created_at TEXT NOT NULL
        ) STRICT;

        INSERT INTO local_installation (id, created_at)
        VALUES (1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
        ON CONFLICT(id) DO NOTHING;
      `);
    },
  },
  {
    id: "20260814_002_tasks",
    apply(database) {
      database.exec(`
        CREATE TABLE tasks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          details TEXT NOT NULL,
          lane TEXT NOT NULL CHECK (lane IN ('main', 'side', 'growth', 'routine')),
          form TEXT NOT NULL CHECK (form IN ('one_off', 'routine', 'challenge', 'event')),
          scheduled_date TEXT NOT NULL,
          time_block TEXT NOT NULL CHECK (time_block IN ('anytime', 'morning', 'afternoon', 'evening')),
          status TEXT NOT NULL CHECK (status IN (
            'planned',
            'in_progress',
            'paused',
            'interrupted',
            'completed',
            'incomplete',
            'pending_resolution',
            'abandoned',
            'closed'
          )),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT
        ) STRICT;

        CREATE INDEX tasks_by_scheduled_date
        ON tasks (scheduled_date, time_block, created_at);

        CREATE UNIQUE INDEX tasks_one_active_main_per_day
        ON tasks (scheduled_date)
        WHERE lane = 'main' AND status IN ('planned', 'in_progress');
      `);
    },
  },
  {
    id: "20260814_003_ai_proposals",
    apply(database) {
      database.exec(`
        CREATE TABLE ai_proposals (
          id TEXT PRIMARY KEY,
          kind TEXT NOT NULL CHECK (kind IN ('task_plan', 'interruption')),
          status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'dismissed')),
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          resolved_at TEXT
        ) STRICT;

        CREATE INDEX ai_proposals_by_status_and_created_at
        ON ai_proposals (status, created_at DESC);
      `);
    },
  },
  {
    id: "20260814_004_task_outcomes",
    apply(database) {
      database.exec(`
        ALTER TABLE tasks ADD COLUMN completion_mode TEXT NOT NULL DEFAULT 'direct'
        CHECK (completion_mode IN ('direct', 'result_report'));

        ALTER TABLE tasks ADD COLUMN experience_reward INTEGER NOT NULL DEFAULT 10
        CHECK (experience_reward BETWEEN 1 AND 100);

        ALTER TABLE tasks ADD COLUMN experience_granted INTEGER NOT NULL DEFAULT 0
        CHECK (experience_granted BETWEEN 0 AND 150);

        ALTER TABLE tasks ADD COLUMN reward_title TEXT NOT NULL DEFAULT '';

        ALTER TABLE tasks ADD COLUMN reward_status TEXT NOT NULL DEFAULT 'none'
        CHECK (reward_status IN ('none', 'locked', 'available', 'claimed', 'forfeited'));

        ALTER TABLE tasks ADD COLUMN penalty_kind TEXT NOT NULL DEFAULT 'none'
        CHECK (penalty_kind IN ('none', 'money', 'physical', 'custom'));

        ALTER TABLE tasks ADD COLUMN penalty_detail TEXT NOT NULL DEFAULT '';

        ALTER TABLE tasks ADD COLUMN penalty_amount INTEGER
        CHECK (penalty_amount IS NULL OR penalty_amount BETWEEN 1 AND 100000);

        ALTER TABLE tasks ADD COLUMN penalty_status TEXT NOT NULL DEFAULT 'none'
        CHECK (penalty_status IN ('none', 'armed', 'pending', 'fulfilled', 'waived'));

        ALTER TABLE tasks ADD COLUMN penalty_due_at TEXT;
        ALTER TABLE tasks ADD COLUMN result_summary TEXT;

        ALTER TABLE tasks ADD COLUMN self_assessment TEXT
        CHECK (self_assessment IS NULL OR self_assessment IN ('basic', 'solid', 'excellent'));

        ALTER TABLE tasks ADD COLUMN result_submitted_at TEXT;
        ALTER TABLE tasks ADD COLUMN incomplete_reason TEXT;

        CREATE INDEX tasks_by_reward_status ON tasks (reward_status, completed_at);
        CREATE INDEX tasks_by_penalty_status ON tasks (penalty_status, penalty_due_at);
      `);
    },
  },
  {
    id: "20260814_005_chapters_and_goals",
    apply(database) {
      database.exec(`
        CREATE TABLE chapters (
          id TEXT PRIMARY KEY,
          domain TEXT NOT NULL CHECK (domain IN ('career', 'learning', 'creation', 'health', 'life')),
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          started_on TEXT NOT NULL,
          ends_on TEXT,
          status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'archived')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        ) STRICT;

        CREATE TABLE goals (
          id TEXT PRIMARY KEY,
          chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE RESTRICT,
          title TEXT NOT NULL,
          definition TEXT NOT NULL,
          metric TEXT NOT NULL,
          target_value INTEGER NOT NULL CHECK (target_value BETWEEN 1 AND 1000000),
          current_value INTEGER NOT NULL DEFAULT 0 CHECK (current_value BETWEEN 0 AND 1000000),
          target_date TEXT,
          status TEXT NOT NULL CHECK (status IN ('active', 'achieved', 'paused', 'abandoned')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX chapters_by_status_and_domain ON chapters (status, domain, started_on DESC);
        CREATE INDEX goals_by_chapter_and_status ON goals (chapter_id, status, created_at);
      `);
    },
  },
  {
    id: "20260814_006_daily_reviews",
    apply(database) {
      database.exec(`
        CREATE TABLE daily_reviews (
          date TEXT PRIMARY KEY,
          progress TEXT NOT NULL,
          obstacles TEXT NOT NULL,
          next_step TEXT NOT NULL,
          keep_as_memory INTEGER NOT NULL CHECK (keep_as_memory IN (0, 1)),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX daily_reviews_by_memory_and_date
        ON daily_reviews (keep_as_memory, date DESC);
      `);
    },
  },
  {
    id: "20260814_007_task_goal_links",
    apply(database) {
      database.exec(`
        ALTER TABLE tasks ADD COLUMN goal_id TEXT REFERENCES goals(id) ON DELETE SET NULL;

        CREATE INDEX tasks_by_goal_id
        ON tasks (goal_id, scheduled_date DESC);
      `);
    },
  },
  {
    id: "20260814_008_task_evidence",
    apply(database) {
      database.exec(`
        CREATE TABLE task_evidence (
          id TEXT PRIMARY KEY,
          task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
          kind TEXT NOT NULL CHECK (kind IN ('penalty')),
          original_filename TEXT NOT NULL,
          stored_filename TEXT NOT NULL UNIQUE,
          mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
          byte_size INTEGER NOT NULL CHECK (byte_size BETWEEN 1 AND 5242880),
          created_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX task_evidence_by_task_and_created_at
        ON task_evidence (task_id, created_at DESC);
      `);
    },
  },
  {
    id: "20260814_009_daily_reminder",
    apply(database) {
      database.exec(`
        CREATE TABLE daily_reminder_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
          time TEXT NOT NULL,
          updated_at TEXT NOT NULL
        ) STRICT;

        INSERT INTO daily_reminder_settings (id, enabled, time, updated_at)
        VALUES (1, 0, '20:00', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
      `);
    },
  },
  {
    id: "20260814_010_onboarding_profile",
    apply(database) {
      database.exec(`
        CREATE TABLE onboarding_profile (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          life_state_title TEXT NOT NULL,
          life_state_description TEXT NOT NULL,
          life_state_started_on TEXT,
          life_state_ends_on TEXT,
          current_context TEXT NOT NULL,
          time_constraints TEXT NOT NULL,
          interruption_patterns TEXT NOT NULL,
          reward_preferences TEXT NOT NULL,
          penalty_preferences TEXT NOT NULL,
          capability_focus TEXT NOT NULL,
          onboarding_completed_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        ) STRICT;

        INSERT INTO onboarding_profile (
          id, life_state_title, life_state_description, life_state_started_on, life_state_ends_on,
          current_context, time_constraints, interruption_patterns, reward_preferences,
          penalty_preferences, capability_focus, onboarding_completed_at, created_at, updated_at
        ) VALUES (
          1, '', '', NULL, NULL, '', '', '', '', '', '', NULL,
          strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        );
      `);
    },
  },
  {
    id: "20260814_011_task_execution",
    apply(database) {
      database.exec(`
        ALTER TABLE tasks ADD COLUMN started_at TEXT;
        ALTER TABLE tasks ADD COLUMN active_started_at TEXT;
        ALTER TABLE tasks ADD COLUMN focus_seconds INTEGER NOT NULL DEFAULT 0 CHECK (focus_seconds >= 0);
        ALTER TABLE tasks ADD COLUMN interruption_count INTEGER NOT NULL DEFAULT 0 CHECK (interruption_count >= 0);

        CREATE TABLE task_execution_events (
          id TEXT PRIMARY KEY,
          task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
          kind TEXT NOT NULL CHECK (kind IN ('paused', 'resumed', 'interrupted')),
          reason TEXT,
          occurred_at TEXT NOT NULL
        ) STRICT;

        CREATE INDEX task_execution_events_by_task_and_time
        ON task_execution_events (task_id, occurred_at DESC);

        DROP INDEX tasks_one_active_main_per_day;

        CREATE INDEX tasks_one_active_main_per_day
        ON tasks (scheduled_date)
        WHERE lane = 'main' AND status IN ('planned', 'in_progress', 'paused', 'interrupted', 'pending_resolution');
      `);
    },
  },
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

export function applyMigrations(database: DatabaseSync): number {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    ) STRICT;
  `);

  database.exec("BEGIN IMMEDIATE");

  try {
    const hasMigration = database.prepare("SELECT 1 FROM schema_migrations WHERE id = ?");
    const markMigration = database.prepare(
      "INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)",
    );

    for (const migration of migrations) {
      if (hasMigration.get(migration.id)) {
        continue;
      }

      migration.apply(database);
      markMigration.run(migration.id, new Date().toISOString());
    }

    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }

  return getAppliedMigrationCount(database);
}

export function getAppliedMigrationCount(database: DatabaseSync): number {
  const result = database.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get() as {
    count: number;
  };

  return result.count;
}
