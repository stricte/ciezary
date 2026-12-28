import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildExportPayload,
  cloneDefaultPlan,
  DEFAULT_SETTINGS,
  getExerciseHistory,
  getLastExerciseLog,
  parseAndValidateImportJson,
  type ImportResult,
  type WorkoutSession,
} from '../../../../shared';
import {
  createCiezaryStore,
  type CiezaryStore,
  type SqliteBindValue,
  type SqliteDriver,
} from '../sqlite-db';

function createNodeSqliteDriver(
  db: DatabaseSync,
  hooks?: { beforeRun?: (source: string, params: SqliteBindValue[]) => void }
): SqliteDriver {
  return {
    async execAsync(source: string) {
      db.exec(source);
    },
    async runAsync(source: string, ...params: SqliteBindValue[]) {
      hooks?.beforeRun?.(source, params);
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

  it('round-trips non-empty rich history across two SQLite databases sorted newest-first', async () => {
    const plan = cloneDefaultPlan();
    plan.warmupNote = 'Rozgrzewka 6 min';
    const richHistory: WorkoutSession[] = [
      {
        id: 'ses-old',
        workoutId: 'A',
        workoutName: 'Trening A',
        date: '2026-12-20T12:00:00.000Z',
        durationMinutes: 45,
        note: 'stary wpis',
        exercises: [
          {
            exerciseId: 'demo-a-2',
            code: '2',
            name: 'Przysiad ze sztangą',
            sets: [{ weight: 25, multiplier: 2, barWeight: 20, totalWeight: 70, reps: '8', done: true }],
            note: '',
          },
        ],
      },
      {
        id: 'ses-new',
        workoutId: 'A',
        workoutName: 'Trening A',
        date: '2026-12-28T18:00:00.000Z',
        durationMinutes: 52,
        note: 'Świetna sesja',
        quickMode: true,
        exercises: [
          {
            exerciseId: 'demo-a-2',
            code: '2',
            name: 'Przysiad ze sztangą',
            sets: [{ weight: 30, multiplier: 2, barWeight: 20, totalWeight: 80, reps: '7', done: true }],
            note: 'zapas 2',
          },
          {
            exerciseId: 'demo-a-5a',
            code: '5A',
            name: 'Uginanie ramion z hantlami',
            sets: [{ weight: 12.5, multiplier: 2, barWeight: 0, totalWeight: 25, reps: '12', done: true }],
            note: '',
          },
          {
            exerciseId: 'demo-a-4',
            code: '4',
            name: 'Wiosłowanie hantlem',
            sets: [{ weight: 22, multiplier: 1, barWeight: 0, totalWeight: 22, reps: '10', done: true }],
            note: '',
          },
        ],
      },
    ];
    const settings = { ...DEFAULT_SETTINGS, theme: 'light' as const, weightStep: 1.25, viewMode: 'log' as const };
    const exported = buildExportPayload({ plan, history: richHistory, settings });

    const targetRawDb = new DatabaseSync(':memory:');
    try {
      const targetStore = createCiezaryStore(async () => createNodeSqliteDriver(targetRawDb));
      await targetStore.saveDraft('A', { startedAt: '2026-12-28T10:00:00.000Z', note: 'stale', exercises: {} });

      const parsed = parseAndValidateImportJson(exported.json);
      await targetStore.importBackupPayload(parsed);

      const loaded = await targetStore.loadAllState();
      expect(loaded.plan).toEqual(plan);
      expect(loaded.settings).toEqual(settings);
      expect(loaded.drafts).toEqual({});
      expect(loaded.history.map((s) => s.id)).toEqual(['ses-new', 'ses-old']);
      expect(loaded.history[0].quickMode).toBe(true);
      expect(getLastExerciseLog(loaded.history, 'demo-a-2')?.sets[0].totalWeight).toBe(80);
      expect(getExerciseHistory(loaded.history, 'demo-a-2')).toHaveLength(2);
      expect(getLastExerciseLog(loaded.history, 'demo-a-5a')?.sets[0].totalWeight).toBe(25);
      expect(getLastExerciseLog(loaded.history, 'demo-a-4')?.sets[0].totalWeight).toBe(22);
    } finally {
      targetRawDb.close();
    }
  });

  it('imports wrapped { plan }, { plan, history } without settings, and clears stale drafts on plan-only', async () => {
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
    await store.saveDraft('B', { startedAt: '2026-12-26T09:00:00.000Z', note: 'old draft', exercises: {} });

    // Wrapped { plan } must preserve existing history & settings and clear stale drafts
    const wrappedResult = parseAndValidateImportJson(JSON.stringify({ plan }));
    const afterWrapped = await store.importBackupPayload(wrappedResult);
    expect(afterWrapped.history).toHaveLength(1);
    expect(afterWrapped.settings.theme).toBe('light');
    expect(afterWrapped.drafts).toEqual({});
    expect((await store.loadAllState()).drafts).toEqual({});

    // { plan, history } without settings keeps fallback/existing settings when passed
    const curState = await store.loadAllState();
    const noSettingsResult = parseAndValidateImportJson(
      JSON.stringify({
        plan: { ...plan, warmupNote: 'bez ustawień' },
        history: [
          null,
          { id: 'ses-new-1', workoutId: 'A', workoutName: 'Trening A', date: '2026-12-27T12:00:00.000Z', exercises: [] },
        ],
      }),
      { settings: curState.settings }
    );
    const afterNoSettings = await store.importBackupPayload(noSettingsResult);
    expect(afterNoSettings.plan.warmupNote).toBe('bez ustawień');
    expect(afterNoSettings.history.map((s) => s.id)).toEqual(['ses-new-1']);
    expect(afterNoSettings.settings.theme).toBe('light');
  });

  it('rolls back SQLite transaction atomically when import fails mid-write', async () => {
    const initialPlan = cloneDefaultPlan();
    initialPlan.warmupNote = 'original warmup';
    const existingSession: WorkoutSession = {
      id: 'ses-original',
      workoutId: 'A',
      workoutName: 'Trening A',
      date: '2026-12-20T12:00:00.000Z',
      durationMinutes: 45,
      note: 'zachowaj mnie',
      exercises: [],
    };
    const initialSettings = { ...DEFAULT_SETTINGS, theme: 'light' as const, weightStep: 1.25 };
    await store.savePlan(initialPlan);
    await store.saveCompletedSession(existingSession);
    await store.saveSettings(initialSettings);

    let shouldFail = true;
    const failingStore = createCiezaryStore(async () =>
      createNodeSqliteDriver(rawDb, {
        beforeRun(source, params) {
          if (shouldFail && source.includes('INSERT INTO workout_history') && params[0] === 'ses-boom') {
            throw new Error('disk full simulation');
          }
        },
      })
    );

    const newPlan = cloneDefaultPlan();
    newPlan.warmupNote = 'should not persist';
    const badPayload: ImportResult = {
      mode: 'full',
      plan: newPlan,
      settings: { ...DEFAULT_SETTINGS, theme: 'dark', weightStep: 5 },
      history: [
        {
          id: 'ses-ok-first',
          workoutId: 'A',
          workoutName: 'Trening A',
          date: '2026-12-27T12:00:00.000Z',
          durationMinutes: 30,
          note: '',
          exercises: [],
        },
        {
          id: 'ses-boom',
          workoutId: 'A',
          workoutName: 'Trening A',
          date: '2026-12-28T12:00:00.000Z',
          durationMinutes: 30,
          note: '',
          exercises: [],
        },
      ],
    };

    await expect(failingStore.importBackupPayload(badPayload)).rejects.toThrow('disk full simulation');
    shouldFail = false;

    const afterRollback = await store.loadAllState();
    expect(afterRollback.plan.warmupNote).toBe('original warmup');
    expect(afterRollback.history).toEqual([existingSession]);
    expect(afterRollback.settings).toEqual(initialSettings);
  });

  it('clears plan to empty and resets back to default demo plan', async () => {
    const empty = await store.clearPlanToEmpty();
    expect(empty.workouts.every((w) => w.exercises.length === 0)).toBe(true);

    const restored = await store.resetPlanToDefault();
    expect(restored.workouts[0].exercises.length).toBeGreaterThan(0);
  });
});
