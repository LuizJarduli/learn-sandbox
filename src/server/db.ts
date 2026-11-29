import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  PreferencesSchema,
  ProgressSnapshotSchema,
  type CodeDraftRecord,
  type DailyActivityRecord,
  type ExamAttemptRecord,
  type LessonProgressRecord,
  type Preferences,
  type PreferencesUpdate,
  type ProgressOverview,
  type ProgressSnapshot,
  type ReviewItemRecord,
} from '../shared/progress-schema.js';

function todayIsoDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function addDays(dateStr: string, delta: number): string {
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function computeStreakDays(activities: DailyActivityRecord[], today = todayIsoDate()): number {
  const activeDates = new Set(
    activities.filter((entry) => entry.minutesStudied > 0 || entry.lessonsCompleted > 0).map((entry) => entry.activityDate),
  );
  if (activeDates.size === 0) return 0;

  let cursor = activeDates.has(today) ? today : addDays(today, -1);
  if (!activeDates.has(cursor)) return 0;

  let streak = 0;
  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export class ProgressStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    // WAL keeps concurrent Vite/Hono reads snappy without SQLITE_BUSY under parallel UI requests.
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS user_preferences (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        locale TEXT NOT NULL DEFAULT 'en',
        theme TEXT NOT NULL DEFAULT 'darcula',
        active_track_id TEXT NOT NULL DEFAULT 'dotnet',
        daily_goal_minutes INTEGER NOT NULL DEFAULT 15
      );

      INSERT OR IGNORE INTO user_preferences (id, locale, theme, active_track_id, daily_goal_minutes)
      VALUES (1, 'en', 'darcula', 'dotnet', 15);

      CREATE TABLE IF NOT EXISTS lesson_progress (
        track_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        last_score INTEGER,
        completed_at TEXT,
        PRIMARY KEY (track_id, unit_id, lesson_id)
      );

      CREATE TABLE IF NOT EXISTS code_drafts (
        track_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        file_path TEXT NOT NULL,
        content TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (track_id, unit_id, lesson_id, file_path)
      );

      CREATE TABLE IF NOT EXISTS exam_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        track_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        score INTEGER NOT NULL,
        passed INTEGER NOT NULL,
        test_out INTEGER NOT NULL DEFAULT 0,
        missed_question_ids TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS review_items (
        id TEXT PRIMARY KEY,
        track_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        concept_tag TEXT NOT NULL,
        interval_days INTEGER NOT NULL DEFAULT 1,
        due_at TEXT NOT NULL,
        missed_count INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS daily_activity (
        activity_date TEXT PRIMARY KEY,
        minutes_studied INTEGER NOT NULL DEFAULT 0,
        lessons_completed INTEGER NOT NULL DEFAULT 0,
        goal_minutes INTEGER NOT NULL DEFAULT 15
      );
    `);
  }

  getPreferences(): Preferences {
    const row = this.db
      .prepare('SELECT locale, theme, active_track_id, daily_goal_minutes FROM user_preferences WHERE id = 1')
      .get() as {
      locale: string;
      theme: string;
      active_track_id: string;
      daily_goal_minutes: number;
    };

    return PreferencesSchema.parse({
      locale: row.locale,
      theme: row.theme,
      activeTrackId: row.active_track_id,
      dailyGoalMinutes: row.daily_goal_minutes,
    });
  }

  updatePreferences(update: PreferencesUpdate): Preferences {
    const next = PreferencesSchema.parse({
      ...this.getPreferences(),
      ...update,
    });

    this.db
      .prepare(
        `UPDATE user_preferences
         SET locale = ?, theme = ?, active_track_id = ?, daily_goal_minutes = ?
         WHERE id = 1`,
      )
      .run(next.locale, next.theme, next.activeTrackId, next.dailyGoalMinutes);

    return next;
  }

  recordStudyActivity(input: { minutes: number; completedLesson?: boolean; date?: string }): void {
    const activityDate = input.date ?? todayIsoDate();
    const { dailyGoalMinutes } = this.getPreferences();
    const completedDelta = input.completedLesson ? 1 : 0;

    this.db
      .prepare(
        `INSERT INTO daily_activity (activity_date, minutes_studied, lessons_completed, goal_minutes)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(activity_date) DO UPDATE SET
           minutes_studied = minutes_studied + excluded.minutes_studied,
           lessons_completed = lessons_completed + excluded.lessons_completed,
           goal_minutes = excluded.goal_minutes`,
      )
      .run(activityDate, Math.max(0, input.minutes), completedDelta, dailyGoalMinutes);
  }

  upsertLessonProgress(record: LessonProgressRecord): void {
    this.db
      .prepare(
        `INSERT INTO lesson_progress (track_id, unit_id, lesson_id, status, attempts, last_score, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(track_id, unit_id, lesson_id) DO UPDATE SET
           status = excluded.status,
           attempts = excluded.attempts,
           last_score = excluded.last_score,
           completed_at = excluded.completed_at`,
      )
      .run(
        record.trackId,
        record.unitId,
        record.lessonId,
        record.status,
        record.attempts,
        record.lastScore,
        record.completedAt,
      );
  }

  getLessonProgress(trackId: string, unitId: string, lessonId: string): LessonProgressRecord | null {
    const row = this.db
      .prepare(
        `SELECT track_id, unit_id, lesson_id, status, attempts, last_score, completed_at
         FROM lesson_progress
         WHERE track_id = ? AND unit_id = ? AND lesson_id = ?`,
      )
      .get(trackId, unitId, lessonId) as
      | {
          track_id: string;
          unit_id: string;
          lesson_id: string;
          status: 'not_started' | 'in_progress' | 'completed';
          attempts: number;
          last_score: number | null;
          completed_at: string | null;
        }
      | undefined;

    if (!row) return null;
    return {
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      status: row.status,
      attempts: row.attempts,
      lastScore: row.last_score,
      completedAt: row.completed_at,
    };
  }

  getCodeDrafts(trackId: string, unitId: string, lessonId: string): Record<string, string> {
    const rows = this.db
      .prepare(
        `SELECT file_path, content
         FROM code_drafts
         WHERE track_id = ? AND unit_id = ? AND lesson_id = ?`,
      )
      .all(trackId, unitId, lessonId) as Array<{ file_path: string; content: string }>;

    const drafts: Record<string, string> = {};
    for (const row of rows) {
      drafts[row.file_path] = row.content;
    }
    return drafts;
  }

  saveCodeDraft(input: {
    trackId: string;
    unitId: string;
    lessonId: string;
    filePath: string;
    content: string;
    updatedAt?: string;
  }): void {
    const updatedAt = input.updatedAt ?? new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO code_drafts (track_id, unit_id, lesson_id, file_path, content, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(track_id, unit_id, lesson_id, file_path) DO UPDATE SET
           content = excluded.content,
           updated_at = excluded.updated_at`,
      )
      .run(input.trackId, input.unitId, input.lessonId, input.filePath, input.content, updatedAt);
  }

  deleteCodeDrafts(trackId: string, unitId: string, lessonId: string): void {
    this.db
      .prepare(
        `DELETE FROM code_drafts
         WHERE track_id = ? AND unit_id = ? AND lesson_id = ?`,
      )
      .run(trackId, unitId, lessonId);
  }

  recordLessonOutcome(input: {
    trackId: string;
    unitId: string;
    lessonId: string;
    passed: boolean;
    score: number;
    estimatedMinutes: number;
    now?: Date;
  }): LessonProgressRecord {
    const now = input.now ?? new Date();
    const existing = this.getLessonProgress(input.trackId, input.unitId, input.lessonId);
    const previouslyCompleted = existing?.status === 'completed';
    const nextStatus = input.passed || previouslyCompleted ? 'completed' : 'in_progress';
    const nextRecord: LessonProgressRecord = {
      trackId: input.trackId,
      unitId: input.unitId,
      lessonId: input.lessonId,
      status: nextStatus,
      attempts: (existing?.attempts ?? 0) + 1,
      lastScore: input.score,
      completedAt: input.passed ? (existing?.completedAt ?? now.toISOString()) : (existing?.completedAt ?? null),
    };

    this.upsertLessonProgress(nextRecord);
    this.recordStudyActivity({
      minutes: input.passed ? (previouslyCompleted ? 2 : input.estimatedMinutes) : 2,
      completedLesson: input.passed && !previouslyCompleted,
      date: todayIsoDate(now),
    });

    return nextRecord;
  }

  recordExamAttempt(input: {
    trackId: string;
    unitId: string;
    score: number;
    passed: boolean;
    testOut: boolean;
    missedQuestionIds: string[];
    now?: Date;
  }): ExamAttemptRecord {
    const createdAt = (input.now ?? new Date()).toISOString();
    const info = this.db
      .prepare(
        `INSERT INTO exam_attempts (track_id, unit_id, score, passed, test_out, missed_question_ids, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.trackId,
        input.unitId,
        input.score,
        input.passed ? 1 : 0,
        input.testOut ? 1 : 0,
        JSON.stringify(input.missedQuestionIds),
        createdAt,
      );

    return {
      id: Number(info.lastInsertRowid),
      trackId: input.trackId,
      unitId: input.unitId,
      score: input.score,
      passed: input.passed,
      testOut: input.testOut,
      missedQuestionIds: input.missedQuestionIds,
      createdAt,
    };
  }

  getExamAttempts(trackId: string, unitId: string): ExamAttemptRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, track_id, unit_id, score, passed, test_out, missed_question_ids, created_at
         FROM exam_attempts
         WHERE track_id = ? AND unit_id = ?
         ORDER BY id DESC`,
      )
      .all(trackId, unitId) as Array<{
      id: number;
      track_id: string;
      unit_id: string;
      score: number;
      passed: number;
      test_out: number;
      missed_question_ids: string;
      created_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      trackId: row.track_id,
      unitId: row.unit_id,
      score: row.score,
      passed: row.passed === 1,
      testOut: row.test_out === 1,
      missedQuestionIds: JSON.parse(row.missed_question_ids) as string[],
      createdAt: row.created_at,
    }));
  }

  enqueueReviewItems(
    items: Array<{
      id: string;
      trackId: string;
      unitId: string;
      lessonId: string;
      conceptTag: string;
      now?: Date;
    }>,
  ): void {
    const stmt = this.db.prepare(
      `INSERT INTO review_items (id, track_id, unit_id, lesson_id, concept_tag, interval_days, due_at, missed_count)
       VALUES (?, ?, ?, ?, ?, 0, ?, 1)
       ON CONFLICT(id) DO UPDATE SET
         interval_days = 0,
         due_at = excluded.due_at,
         missed_count = missed_count + 1`,
    );

    for (const item of items) {
      const dueAt = (item.now ?? new Date()).toISOString();
      stmt.run(item.id, item.trackId, item.unitId, item.lessonId, item.conceptTag, dueAt);
    }
  }

  listDueReviewItems(now = new Date()): ReviewItemRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, track_id, unit_id, lesson_id, concept_tag, interval_days, due_at, missed_count
         FROM review_items
         WHERE due_at <= ?
         ORDER BY due_at ASC, missed_count DESC`,
      )
      .all(now.toISOString()) as Array<{
      id: string;
      track_id: string;
      unit_id: string;
      lesson_id: string;
      concept_tag: string;
      interval_days: number;
      due_at: string;
      missed_count: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      conceptTag: row.concept_tag,
      intervalDays: row.interval_days,
      dueAt: row.due_at,
      missedCount: row.missed_count,
    }));
  }

  listReviewItemsByTrack(trackId: string): ReviewItemRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, track_id, unit_id, lesson_id, concept_tag, interval_days, due_at, missed_count
         FROM review_items
         WHERE track_id = ?
         ORDER BY missed_count DESC, due_at ASC`,
      )
      .all(trackId) as Array<{
      id: string;
      track_id: string;
      unit_id: string;
      lesson_id: string;
      concept_tag: string;
      interval_days: number;
      due_at: string;
      missed_count: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      conceptTag: row.concept_tag,
      intervalDays: row.interval_days,
      dueAt: row.due_at,
      missedCount: row.missed_count,
    }));
  }

  getReviewItem(id: string): ReviewItemRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, track_id, unit_id, lesson_id, concept_tag, interval_days, due_at, missed_count
         FROM review_items
         WHERE id = ?`,
      )
      .get(id) as
      | {
          id: string;
          track_id: string;
          unit_id: string;
          lesson_id: string;
          concept_tag: string;
          interval_days: number;
          due_at: string;
          missed_count: number;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      conceptTag: row.concept_tag,
      intervalDays: row.interval_days,
      dueAt: row.due_at,
      missedCount: row.missed_count,
    };
  }

  updateReviewItemSchedule(
    id: string,
    update: { intervalDays: number; dueAt: string; missedCount: number },
  ): ReviewItemRecord {
    this.db
      .prepare(
        `UPDATE review_items
         SET interval_days = ?, due_at = ?, missed_count = ?
         WHERE id = ?`,
      )
      .run(update.intervalDays, update.dueAt, update.missedCount, id);

    const updated = this.getReviewItem(id);
    if (!updated) {
      throw new Error(`Review item "${id}" disappeared during update`);
    }
    return updated;
  }

  getOverview(now = new Date()): ProgressOverview {
    const preferences = this.getPreferences();
    const today = todayIsoDate(now);
    const nowIso = now.toISOString();

    const dailyRows = this.db
      .prepare(
        'SELECT activity_date, minutes_studied, lessons_completed, goal_minutes FROM daily_activity ORDER BY activity_date DESC',
      )
      .all() as Array<{
      activity_date: string;
      minutes_studied: number;
      lessons_completed: number;
      goal_minutes: number;
    }>;

    const activities: DailyActivityRecord[] = dailyRows.map((row) => ({
      activityDate: row.activity_date,
      minutesStudied: row.minutes_studied,
      lessonsCompleted: row.lessons_completed,
      goalMinutes: row.goal_minutes,
    }));

    const todayRow = activities.find((entry) => entry.activityDate === today);

    const progressRows = this.db
      .prepare(
        'SELECT track_id, unit_id, lesson_id, status, attempts, last_score, completed_at FROM lesson_progress',
      )
      .all() as Array<{
      track_id: string;
      unit_id: string;
      lesson_id: string;
      status: 'not_started' | 'in_progress' | 'completed';
      attempts: number;
      last_score: number | null;
      completed_at: string | null;
    }>;

    const lessonProgress: LessonProgressRecord[] = progressRows.map((row) => ({
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      status: row.status,
      attempts: row.attempts,
      lastScore: row.last_score,
      completedAt: row.completed_at,
    }));

    const completedLessonKeys = lessonProgress
      .filter((item) => item.status === 'completed')
      .map((item) => `${item.trackId}:${item.unitId}:${item.lessonId}`);

    const dueRow = this.db
      .prepare('SELECT COUNT(*) AS count FROM review_items WHERE due_at <= ?')
      .get(nowIso) as { count: number };

    const passedUnits = this.db
      .prepare('SELECT DISTINCT track_id, unit_id FROM exam_attempts WHERE passed = 1')
      .all() as Array<{ track_id: string; unit_id: string }>;

    const unlockedUnitKeys = passedUnits.map((row) => `${row.track_id}:${row.unit_id}`);

    return {
      preferences,
      streakDays: computeStreakDays(activities, today),
      todayMinutes: todayRow?.minutesStudied ?? 0,
      dueReviewCount: dueRow.count,
      completedLessonKeys,
      unlockedUnitKeys,
      lessonProgress,
    };
  }

  exportSnapshot(now = new Date()): ProgressSnapshot {
    const preferences = this.getPreferences();

    const lessonProgress = (
      this.db
        .prepare(
          'SELECT track_id, unit_id, lesson_id, status, attempts, last_score, completed_at FROM lesson_progress',
        )
        .all() as Array<{
        track_id: string;
        unit_id: string;
        lesson_id: string;
        status: 'not_started' | 'in_progress' | 'completed';
        attempts: number;
        last_score: number | null;
        completed_at: string | null;
      }>
    ).map((row) => ({
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      status: row.status,
      attempts: row.attempts,
      lastScore: row.last_score,
      completedAt: row.completed_at,
    }));

    const dailyActivity: DailyActivityRecord[] = (
      this.db
        .prepare(
          'SELECT activity_date, minutes_studied, lessons_completed, goal_minutes FROM daily_activity ORDER BY activity_date ASC',
        )
        .all() as Array<{
        activity_date: string;
        minutes_studied: number;
        lessons_completed: number;
        goal_minutes: number;
      }>
    ).map((row) => ({
      activityDate: row.activity_date,
      minutesStudied: row.minutes_studied,
      lessonsCompleted: row.lessons_completed,
      goalMinutes: row.goal_minutes,
    }));

    const examAttempts: ExamAttemptRecord[] = (
      this.db
        .prepare(
          'SELECT id, track_id, unit_id, score, passed, test_out, missed_question_ids, created_at FROM exam_attempts ORDER BY id ASC',
        )
        .all() as Array<{
        id: number;
        track_id: string;
        unit_id: string;
        score: number;
        passed: number;
        test_out: number;
        missed_question_ids: string;
        created_at: string;
      }>
    ).map((row) => ({
      id: row.id,
      trackId: row.track_id,
      unitId: row.unit_id,
      score: row.score,
      passed: row.passed === 1,
      testOut: row.test_out === 1,
      missedQuestionIds: JSON.parse(row.missed_question_ids) as string[],
      createdAt: row.created_at,
    }));

    const reviewItems: ReviewItemRecord[] = (
      this.db
        .prepare(
          'SELECT id, track_id, unit_id, lesson_id, concept_tag, interval_days, due_at, missed_count FROM review_items',
        )
        .all() as Array<{
        id: string;
        track_id: string;
        unit_id: string;
        lesson_id: string;
        concept_tag: string;
        interval_days: number;
        due_at: string;
        missed_count: number;
      }>
    ).map((row) => ({
      id: row.id,
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      conceptTag: row.concept_tag,
      intervalDays: row.interval_days,
      dueAt: row.due_at,
      missedCount: row.missed_count,
    }));

    const codeDrafts: CodeDraftRecord[] = (
      this.db
        .prepare('SELECT track_id, unit_id, lesson_id, file_path, content, updated_at FROM code_drafts')
        .all() as Array<{
        track_id: string;
        unit_id: string;
        lesson_id: string;
        file_path: string;
        content: string;
        updated_at: string;
      }>
    ).map((row) => ({
      trackId: row.track_id,
      unitId: row.unit_id,
      lessonId: row.lesson_id,
      filePath: row.file_path,
      content: row.content,
      updatedAt: row.updated_at,
    }));

    return ProgressSnapshotSchema.parse({
      version: 1,
      exportedAt: now.toISOString(),
      preferences,
      lessonProgress,
      dailyActivity,
      examAttempts,
      reviewItems,
      codeDrafts,
    });
  }

  importSnapshot(rawPayload: unknown): ProgressSnapshot {
    const snapshot = ProgressSnapshotSchema.parse(rawPayload);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.exec(`
        DELETE FROM lesson_progress;
        DELETE FROM code_drafts;
        DELETE FROM exam_attempts;
        DELETE FROM review_items;
        DELETE FROM daily_activity;
      `);

      this.updatePreferences(snapshot.preferences);

      const insertLesson = this.db.prepare(
        `INSERT INTO lesson_progress (track_id, unit_id, lesson_id, status, attempts, last_score, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const item of snapshot.lessonProgress) {
        insertLesson.run(
          item.trackId,
          item.unitId,
          item.lessonId,
          item.status,
          item.attempts,
          item.lastScore,
          item.completedAt,
        );
      }

      const insertDaily = this.db.prepare(
        `INSERT INTO daily_activity (activity_date, minutes_studied, lessons_completed, goal_minutes)
         VALUES (?, ?, ?, ?)`,
      );
      for (const day of snapshot.dailyActivity) {
        insertDaily.run(day.activityDate, day.minutesStudied, day.lessonsCompleted, day.goalMinutes);
      }

      const insertAttempt = this.db.prepare(
        `INSERT INTO exam_attempts (track_id, unit_id, score, passed, test_out, missed_question_ids, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const attempt of snapshot.examAttempts) {
        insertAttempt.run(
          attempt.trackId,
          attempt.unitId,
          attempt.score,
          attempt.passed ? 1 : 0,
          attempt.testOut ? 1 : 0,
          JSON.stringify(attempt.missedQuestionIds),
          attempt.createdAt,
        );
      }

      const insertReview = this.db.prepare(
        `INSERT INTO review_items (id, track_id, unit_id, lesson_id, concept_tag, interval_days, due_at, missed_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const review of snapshot.reviewItems) {
        insertReview.run(
          review.id,
          review.trackId,
          review.unitId,
          review.lessonId,
          review.conceptTag,
          review.intervalDays,
          review.dueAt,
          review.missedCount,
        );
      }

      const insertDraft = this.db.prepare(
        `INSERT INTO code_drafts (track_id, unit_id, lesson_id, file_path, content, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      );
      for (const draft of snapshot.codeDrafts) {
        insertDraft.run(
          draft.trackId,
          draft.unitId,
          draft.lessonId,
          draft.filePath,
          draft.content,
          draft.updatedAt,
        );
      }

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return snapshot;
  }

  close(): void {
    this.db.close();
  }
}
