import type { DatabaseSync } from "node:sqlite";

import type { Chapter, ChapterWithGoals, Goal, GoalEditInput, GoalMapResponse } from "@mainline/contracts";

interface ChapterRow {
  id: string; domain: Chapter["domain"]; title: string; description: string; started_on: string; ends_on: string | null;
  status: Chapter["status"]; created_at: string; updated_at: string;
}

interface GoalRow {
  id: string; chapter_id: string; title: string; definition: string; metric: string; target_value: number; current_value: number;
  target_date: string | null; status: Goal["status"]; archived_at: string | null; created_at: string; updated_at: string;
  progress_recorded: number;
}

interface GoalTaskCountRow {
  goal_id: string;
  task_count: number;
}

function toChapter(row: ChapterRow): Chapter {
  return { id: row.id, domain: row.domain, title: row.title, description: row.description, startedOn: row.started_on, endsOn: row.ends_on, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at };
}

function toGoal(row: GoalRow, linkedTaskCount = 0): Goal {
  return {
    id: row.id, chapterId: row.chapter_id, title: row.title, definition: row.definition, metric: row.metric,
    targetValue: row.target_value, currentValue: row.current_value, linkedTaskCount,
    metricLocked: row.current_value > 0 || row.progress_recorded === 1,
    targetDate: row.target_date, status: row.status, archivedAt: row.archived_at, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

const goalSelect = `SELECT g.*, EXISTS (
  SELECT 1 FROM goal_progress_events WHERE goal_id = g.id
) AS progress_recorded FROM goals g`;

export class GoalRepository {
  constructor(private readonly database: DatabaseSync) {}

  listMap(): GoalMapResponse {
    const chapters = this.database.prepare("SELECT * FROM chapters ORDER BY status = 'active' DESC, started_on DESC, created_at DESC").all() as unknown as ChapterRow[];
    const goals = this.database.prepare(`${goalSelect} ORDER BY archived_at IS NULL DESC, status = 'active' DESC, created_at ASC`).all() as unknown as GoalRow[];
    const taskCounts = this.database.prepare("SELECT goal_id, COUNT(*) AS task_count FROM tasks WHERE goal_id IS NOT NULL GROUP BY goal_id").all() as unknown as GoalTaskCountRow[];
    const countByGoal = new Map(taskCounts.map((item) => [item.goal_id, item.task_count]));
    const byChapter = new Map<string, Goal[]>();
    for (const row of goals) {
      const goal = toGoal(row, countByGoal.get(row.id) ?? 0);
      byChapter.set(goal.chapterId, [...(byChapter.get(goal.chapterId) ?? []), goal]);
    }
    return { chapters: chapters.map((chapter): ChapterWithGoals => ({ ...toChapter(chapter), goals: byChapter.get(chapter.id) ?? [] })) };
  }

  createChapter(chapter: Chapter): Chapter {
    this.database.prepare("INSERT INTO chapters (id, domain, title, description, started_on, ends_on, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(chapter.id, chapter.domain, chapter.title, chapter.description, chapter.startedOn, chapter.endsOn, chapter.status, chapter.createdAt, chapter.updatedAt);
    return chapter;
  }

  createGoal(goal: Omit<Goal, "linkedTaskCount" | "metricLocked" | "archivedAt">): Goal {
    this.database.prepare("INSERT INTO goals (id, chapter_id, title, definition, metric, target_value, current_value, target_date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(goal.id, goal.chapterId, goal.title, goal.definition, goal.metric, goal.targetValue, goal.currentValue, goal.targetDate, goal.status, goal.createdAt, goal.updatedAt);
    return { ...goal, linkedTaskCount: 0, metricLocked: false, archivedAt: null };
  }

  findChapter(id: string): Chapter | undefined {
    const row = this.database.prepare("SELECT * FROM chapters WHERE id = ?").get(id) as ChapterRow | undefined;
    return row ? toChapter(row) : undefined;
  }

  findGoal(id: string): Goal | undefined {
    const row = this.database.prepare(`${goalSelect} WHERE g.id = ?`).get(id) as GoalRow | undefined;
    return row ? toGoal(row, this.getLinkedTaskCount(id)) : undefined;
  }

  editGoal(id: string, input: GoalEditInput, status: Goal["status"], updatedAt: string): Goal {
    this.database.prepare(`UPDATE goals SET chapter_id = ?, title = ?, definition = ?, metric = ?,
      target_value = ?, target_date = ?, status = ?, updated_at = ? WHERE id = ?`)
      .run(input.chapterId, input.title, input.definition, input.metric, input.targetValue, input.targetDate, status, updatedAt, id);
    return this.findGoal(id)!;
  }

  setArchived(id: string, archivedAt: string | null, updatedAt: string): Goal {
    this.database.prepare("UPDATE goals SET archived_at = ?, updated_at = ? WHERE id = ?").run(archivedAt, updatedAt, id);
    return this.findGoal(id)!;
  }

  updateProgress(goal: Goal, currentValue: number, date: string, updatedAt: string): Goal {
    const status = currentValue >= goal.targetValue ? "achieved" : "active";
    this.database.prepare("UPDATE goals SET current_value = ?, status = ?, updated_at = ? WHERE id = ?")
      .run(currentValue, status, updatedAt, goal.id);
    this.database.prepare(`INSERT INTO goal_progress_events (goal_id, before_value, after_value, date, created_at)
      VALUES (?, ?, ?, ?, ?)`).run(goal.id, goal.currentValue, currentValue, date, updatedAt);
    return this.findGoal(goal.id)!;
  }

  transaction<T>(work: () => T): T {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.database.exec("COMMIT");
      return result;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  private getLinkedTaskCount(goalId: string): number {
    const result = this.database.prepare("SELECT COUNT(*) AS task_count FROM tasks WHERE goal_id = ?").get(goalId) as { task_count: number };
    return result.task_count;
  }
}
