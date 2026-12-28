import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildExportPayload,
  cloneDefaultPlan,
  DEFAULT_SETTINGS,
  parseAndValidateImportJson,
  type WorkoutSession,
} from '../../../../shared';
import {
  createCiezaryStore,
  type CiezaryStore,
  type SqliteBindValue,
  type SqliteDriver,
} from '../sqlite-db';

function createNodeSqliteDriver(db: DatabaseSync): SqliteDriver {
  return {
    async execAsync(source: string) {
      db.exec(source);
    },
    async runAsync(source: string, ...params: SqliteBindValue[]) {
      return db.prepare(source).run(...params);
    },
    async getFirstAsync<T>(source: string, ...params: SqliteBindValue[]) {
      const row = db.prepare(source).get(...params);
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, ...params: SqliteBindValue[]) {
      return db.prepare(source).all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

describe('mobile sqlite-db (real SQLite)', () => {
  let rawDb: DatabaseSync;
  let store: CiezaryStore;

  beforeEach(() => {
    rawDb = new DatabaseSync(':memory:');
    store = createCiezaryStore(async () => createNodeSqliteDriver(rawDb));
  });

  afterEach(() => {
    rawDb.close();
  });

  it('loads default demo plan and settings on a fresh database', async () => {
    const state = await store.loadAllState();
    expect(state.plan.workouts.map((w) => w.id)).toEqual(['A', 'B', 'C']);
    expect(state.history).toEqual([]);
    expect(state.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('persists quick exercise logs, merges same-day writes, and supports concurrent calls', async () => {
    const plan = cloneDefaultPlan();
    const workoutA = plan.workouts[0];
    const ex1 = workoutA.exercises[2];
    const ex2 = workoutA.exercises[3];

    await Promise.all([
      store.saveQuickExerciseLog({
        workoutId: 'A',
        workoutName: 'Trening A',
        exercise: ex1,
        weight: 30,
        repsText: '8, 8, 7',
        note: 'pewnie',
        nowIso: '2026-12-28T10:00:00.000Z',
      }),
      store.saveQuickExerciseLog({
        workoutId: 'A',
        workoutName: 'Trening A',
        exercise: ex2,
        weight: 20,
        repsText: '10',
        note: '',
        nowIso: '2026-12-28T10:05:00.000Z',
      }),
    ]);

    const state = await store.loadAllState();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].exercises).toHaveLength(2);
    expect(state.history[0].exercises.find((e) => e.exerciseId === ex1.id)?.sets[0].totalWeight).toBe(80);
  });

  it('saves completed sessions, clears matching draft, and deletes sessions', async () => {
    await store.saveDraft('A', {
      startedAt: '2026-12-28T09:00:00.000Z',
      note: 'test',
      exercises: {},
    });

    const session: WorkoutSession = {
      id: 'ses-100',
      workoutId: 'A',
      workoutName: 'Trening A',
      date: '2026-12-28T09:50:00.000Z',
      durationMinutes: 50,
      note: 'super trening',
      exercises: [],
    };
    const afterSave = await store.saveCompletedSession(session);
    expect(afterSave).toHaveLength(1);
    expect((await store.loadAllState()).drafts.A).toBeUndefined();

    const afterDelete = await store.deleteSession('ses-100');
    expect(afterDelete).toHaveLength(0);
  });

  it('imports full backup and plan-only JSON without losing existing history on plan-only', async () => {
    const plan = cloneDefaultPlan();
    const session: WorkoutSession = {
      id: 'ses-keep',
      workoutId: 'B',
      workoutName: 'Trening B',
      date: '2026-12-25T12:00:00.000Z',
      durationMinutes: 40,
      note: '',
      exercises: [],
    };
    await store.saveCompletedSession(session);
    await store.saveSettings({ ...DEFAULT_SETTINGS, theme: 'light', weightStep: 1.25 });

    // Plan-only import must preserve existing history & settings
    const planOnlyResult = parseAndValidateImportJson(JSON.stringify(plan));
    const afterPlanOnly = await store.importBackupPayload(planOnlyResult);
    expect(afterPlanOnly.history).toHaveLength(1);
    expect(afterPlanOnly.settings.theme).toBe('light');

    // Full backup import replaces history & settings
    const exported = buildExportPayload({
      plan: { ...plan, warmupNote: 'nowa rozgrzewka' },
      history: [],
      settings: { ...DEFAULT_SETTINGS, theme: 'dark', weightStep: 5 },
    });
    const fullResult = parseAndValidateImportJson(exported.json);
    const afterFull = await store.importBackupPayload(fullResult);
    expect(afterFull.plan.warmupNote).toBe('nowa rozgrzewka');
    expect(afterFull.history).toHaveLength(0);
    expect(afterFull.settings.weightStep).toBe(5);
  });

  it('clears plan to empty and resets back to default demo plan', async () => {
    const empty = await store.clearPlanToEmpty();
    expect(empty.workouts.every((w) => w.exercises.length === 0)).toBe(true);

    const restored = await store.resetPlanToDefault();
    expect(restored.workouts[0].exercises.length).toBeGreaterThan(0);
  });
});
