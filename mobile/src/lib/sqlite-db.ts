import {
  DEFAULT_SETTINGS,
  buildQuickExerciseLogHistory,
  cloneDefaultPlan,
  createEmptyPlan,
  isValidPlan,
  normalizeSettings,
  type AppSettings,
  type AppStateData,
  type ImportResult,
  type PlanExercise,
  type TrainingPlan,
  type WorkoutDraft,
  type WorkoutSession,
} from '../../../shared';

export const SQLITE_DB_NAME = 'ciezary.db';

export type SqliteBindValue = string | number | null;

export interface SqliteDriver {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqliteBindValue[]): Promise<unknown>;
  getFirstAsync<T>(source: string, ...params: SqliteBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SqliteBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

interface MetaRow {
  key: string;
  value: string;
}

interface WorkoutHistoryRow {
  id: string;
  workout_id: string;
  date: string;
  payload: string;
}

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_history (
  id TEXT PRIMARY KEY NOT NULL,
  workout_id TEXT NOT NULL,
  date TEXT NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workout_history_date ON workout_history (date DESC);
`;

const UPSERT_META_SQL = `
INSERT INTO meta (key, value) VALUES (?, ?)
ON CONFLICT(key) DO UPDATE SET value = excluded.value
`;

const UPSERT_SESSION_SQL = `
INSERT INTO workout_history (id, workout_id, date, payload) VALUES (?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  workout_id = excluded.workout_id,
  date = excluded.date,
  payload = excluded.payload
`;

const META_KEYS = {
  plan: 'plan',
  settings: 'settings',
  drafts: 'drafts',
} as const;

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface CiezaryStore {
  loadAllState(): Promise<AppStateData>;
  savePlan(plan: TrainingPlan): Promise<void>;
  saveSettings(settings: AppSettings): Promise<void>;
  saveDraft(workoutId: string, draft: WorkoutDraft): Promise<Record<string, WorkoutDraft>>;
  clearDraft(workoutId: string): Promise<Record<string, WorkoutDraft>>;
  clearAllDrafts(): Promise<void>;
  saveCompletedSession(session: WorkoutSession): Promise<WorkoutSession[]>;
  deleteSession(sessionId: string): Promise<WorkoutSession[]>;
  saveQuickExerciseLog(input: {
    workoutId: string;
    workoutName: string;
    exercise: PlanExercise;
    weight: unknown;
    repsText: string;
    note: string;
    nowIso?: string;
  }): Promise<WorkoutSession[]>;
  importBackupPayload(result: ImportResult): Promise<{
    plan: TrainingPlan;
    history: WorkoutSession[];
    settings: AppSettings;
    drafts: Record<string, WorkoutDraft>;
  }>;
  resetPlanToDefault(): Promise<TrainingPlan>;
  clearPlanToEmpty(): Promise<TrainingPlan>;
  clearAllHistory(): Promise<void>;
}

export function createCiezaryStore(
  getDriver: () => Promise<SqliteDriver>
): CiezaryStore {
  let initPromise: Promise<SqliteDriver> | null = null;
  // Serialize write transactions so overlapping calls never conflict in SQLite.
  let writeQueue: Promise<void> = Promise.resolve();

  function runSerializedWrite<T>(task: () => Promise<T>): Promise<T> {
    const run = writeQueue.then(task, task);
    writeQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async function ensureReady(): Promise<SqliteDriver> {
    if (!initPromise) {
      initPromise = getDriver()
        .then(async (driver) => {
          await driver.execAsync(SCHEMA_SQL);
          return driver;
        })
        .catch((err) => {
          initPromise = null;
          throw err;
        });
    }
    return initPromise;
  }

  async function readMetaValue<T>(
    driver: SqliteDriver,
    key: string,
    fallback: T
  ): Promise<T> {
    const row = await driver.getFirstAsync<MetaRow>(
      'SELECT key, value FROM meta WHERE key = ?',
      key
    );
    return safeJsonParse<T>(row?.value, fallback);
  }

  async function readAllHistory(driver: SqliteDriver): Promise<WorkoutSession[]> {
    const rows = await driver.getAllAsync<WorkoutHistoryRow>(
      'SELECT id, workout_id, date, payload FROM workout_history ORDER BY date DESC'
    );
    const sessions: WorkoutSession[] = [];
    for (const row of rows) {
      const parsed = safeJsonParse<WorkoutSession | null>(row.payload, null);
      if (parsed && typeof parsed === 'object' && parsed.id) {
        sessions.push(parsed);
      }
    }
    return sessions;
  }

  async function readDrafts(
    driver: SqliteDriver
  ): Promise<Record<string, WorkoutDraft>> {
    const raw = await readMetaValue<unknown>(driver, META_KEYS.drafts, {});
    return raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, WorkoutDraft>)
      : {};
  }

  return {
    async loadAllState(): Promise<AppStateData> {
      const driver = await ensureReady();
      const storedPlan = await readMetaValue<unknown>(driver, META_KEYS.plan, null);
      const storedSettings = await readMetaValue<Partial<AppSettings>>(
        driver,
        META_KEYS.settings,
        {}
      );
      const drafts = await readDrafts(driver);
      const history = await readAllHistory(driver);

      return {
        plan: isValidPlan(storedPlan) ? storedPlan : cloneDefaultPlan(),
        history,
        drafts,
        settings: normalizeSettings({ ...DEFAULT_SETTINGS, ...(storedSettings || {}) }),
      };
    },

    async savePlan(plan: TrainingPlan): Promise<void> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        await driver.runAsync(UPSERT_META_SQL, META_KEYS.plan, JSON.stringify(plan));
      });
    },

    async saveSettings(settings: AppSettings): Promise<void> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        const normalized = normalizeSettings(settings);
        await driver.runAsync(
          UPSERT_META_SQL,
          META_KEYS.settings,
          JSON.stringify(normalized)
        );
      });
    },

    async saveDraft(
      workoutId: string,
      draft: WorkoutDraft
    ): Promise<Record<string, WorkoutDraft>> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        let next: Record<string, WorkoutDraft> = {};
        await driver.withTransactionAsync(async () => {
          const current = await readDrafts(driver);
          next = { ...current, [workoutId]: draft };
          await driver.runAsync(
            UPSERT_META_SQL,
            META_KEYS.drafts,
            JSON.stringify(next)
          );
        });
        return next;
      });
    },

    async clearDraft(workoutId: string): Promise<Record<string, WorkoutDraft>> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        let next: Record<string, WorkoutDraft> = {};
        await driver.withTransactionAsync(async () => {
          const current = await readDrafts(driver);
          next = { ...current };
          delete next[workoutId];
          await driver.runAsync(
            UPSERT_META_SQL,
            META_KEYS.drafts,
            JSON.stringify(next)
          );
        });
        return next;
      });
    },

    async clearAllDrafts(): Promise<void> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        await driver.runAsync(UPSERT_META_SQL, META_KEYS.drafts, JSON.stringify({}));
      });
    },

    async saveCompletedSession(session: WorkoutSession): Promise<WorkoutSession[]> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        let updated: WorkoutSession[] = [];
        await driver.withTransactionAsync(async () => {
          await driver.runAsync(
            UPSERT_SESSION_SQL,
            session.id,
            session.workoutId,
            session.date,
            JSON.stringify(session)
          );
          const drafts = await readDrafts(driver);
          if (drafts[session.workoutId]) {
            const nextDrafts = { ...drafts };
            delete nextDrafts[session.workoutId];
            await driver.runAsync(
              UPSERT_META_SQL,
              META_KEYS.drafts,
              JSON.stringify(nextDrafts)
            );
          }
          updated = await readAllHistory(driver);
        });
        return updated;
      });
    },

    async deleteSession(sessionId: string): Promise<WorkoutSession[]> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        let updated: WorkoutSession[] = [];
        await driver.withTransactionAsync(async () => {
          await driver.runAsync('DELETE FROM workout_history WHERE id = ?', sessionId);
          updated = await readAllHistory(driver);
        });
        return updated;
      });
    },

    async saveQuickExerciseLog(input): Promise<WorkoutSession[]> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        let nextHistory: WorkoutSession[] = [];
        await driver.withTransactionAsync(async () => {
          const current = await readAllHistory(driver);
          const { history, updatedSession } = buildQuickExerciseLogHistory(
            input,
            current
          );
          await driver.runAsync(
            UPSERT_SESSION_SQL,
            updatedSession.id,
            updatedSession.workoutId,
            updatedSession.date,
            JSON.stringify(updatedSession)
          );
          nextHistory = history;
        });
        return nextHistory;
      });
    },

    async importBackupPayload(result: ImportResult) {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        let drafts: Record<string, WorkoutDraft> = {};
        let history: WorkoutSession[] = [];
        let settings: AppSettings = normalizeSettings(result.settings);

        await driver.withTransactionAsync(async () => {
          await driver.runAsync(
            UPSERT_META_SQL,
            META_KEYS.plan,
            JSON.stringify(result.plan)
          );

          if (result.mode === 'full') {
            settings = normalizeSettings(result.settings);
            await driver.runAsync(
              UPSERT_META_SQL,
              META_KEYS.settings,
              JSON.stringify(settings)
            );
            await driver.runAsync('DELETE FROM workout_history');
            for (const session of result.history) {
              if (!session || typeof session !== 'object' || !session.id) continue;
              await driver.runAsync(
                UPSERT_SESSION_SQL,
                session.id,
                session.workoutId || '',
                session.date || '',
                JSON.stringify(session)
              );
            }
            drafts = {};
            await driver.runAsync(
              UPSERT_META_SQL,
              META_KEYS.drafts,
              JSON.stringify({})
            );
            history = await readAllHistory(driver);
          } else {
            drafts = await readDrafts(driver);
            const existingSettings = await readMetaValue<Partial<AppSettings>>(
              driver,
              META_KEYS.settings,
              {}
            );
            settings = normalizeSettings({
              ...DEFAULT_SETTINGS,
              ...(existingSettings || {}),
            });
            history = await readAllHistory(driver);
          }
        });

        return { plan: result.plan, history, settings, drafts };
      });
    },

    async resetPlanToDefault(): Promise<TrainingPlan> {
      const plan = cloneDefaultPlan();
      await runSerializedWrite(async () => {
        const driver = await ensureReady();
        await driver.runAsync(UPSERT_META_SQL, META_KEYS.plan, JSON.stringify(plan));
      });
      return plan;
    },

    async clearPlanToEmpty(): Promise<TrainingPlan> {
      const plan = createEmptyPlan();
      await runSerializedWrite(async () => {
        const driver = await ensureReady();
        await driver.withTransactionAsync(async () => {
          await driver.runAsync(
            UPSERT_META_SQL,
            META_KEYS.plan,
            JSON.stringify(plan)
          );
          await driver.runAsync(
            UPSERT_META_SQL,
            META_KEYS.drafts,
            JSON.stringify({})
          );
        });
      });
      return plan;
    },

    async clearAllHistory(): Promise<void> {
      return runSerializedWrite(async () => {
        const driver = await ensureReady();
        await driver.runAsync('DELETE FROM workout_history');
      });
    },
  };
}

let defaultDriverPromise: Promise<SqliteDriver> | null = null;

async function getExpoSqliteDriver(): Promise<SqliteDriver> {
  if (!defaultDriverPromise) {
    defaultDriverPromise = import('expo-sqlite')
      .then((SQLite) => SQLite.openDatabaseAsync(SQLITE_DB_NAME))
      .then((db) => db as unknown as SqliteDriver)
      .catch((err) => {
        defaultDriverPromise = null;
        throw err;
      });
  }
  return defaultDriverPromise;
}

export const mobileDb: CiezaryStore = createCiezaryStore(getExpoSqliteDriver);
