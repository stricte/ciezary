import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildExportPayload as buildSharedExportPayload,
  cloneDefaultPlan as cloneSharedDefaultPlan,
  parseAndValidateImportJson as parseSharedImportJson,
} from '../../shared';
import { cloneDefaultPlan } from '../default-plan.js';
import {
  buildExportPayload as buildWebExportPayload,
  DEFAULT_SETTINGS,
  importAllData,
  loadState,
  MAX_IMPORT_FILE_BYTES,
  saveHistory,
  saveSettings,
} from '../storage.js';

function createLocalStorageMock() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

function makeRichHistory() {
  return [
    {
      id: 'ses-web-1',
      workoutId: 'A',
      workoutName: 'Trening A',
      date: '2026-12-28T18:00:00.000Z',
      durationMinutes: 50,
      note: 'Równa forma',
      quickMode: true,
      exercises: [
        {
          exerciseId: 'demo-a-2',
          code: '2',
          name: 'Przysiad ze sztangą',
          sets: [
            { weight: 30, multiplier: 2, barWeight: 20, totalWeight: 80, reps: '8', done: true },
          ],
          note: 'dobry zapas',
        },
        {
          exerciseId: 'demo-a-5a',
          code: '5A',
          name: 'Uginanie ramion z hantlami',
          sets: [
            { weight: 12.5, multiplier: 2, barWeight: 0, totalWeight: 25, reps: '12', done: true },
          ],
          note: '',
        },
      ],
    },
  ];
}

describe('web js/storage.js JSON export/import & cross-platform compatibility', () => {
  beforeEach(() => {
    globalThis.localStorage = createLocalStorageMock();
  });

  afterEach(() => {
    delete globalThis.localStorage;
  });

  it('round-trips full backup JSON with non-empty history and persists to localStorage', () => {
    const plan = cloneDefaultPlan();
    plan.warmupNote = 'Webowa rozgrzewka';
    const history = makeRichHistory();
    const settings = {
      theme: 'light',
      weightStep: 1.25,
      autoStartTimer: false,
      soundEnabled: false,
      viewMode: 'log',
    };

    const exported = buildWebExportPayload({ plan, history, settings });
    expect(exported.payload.app).toBe('ciezary');
    expect(exported.payload.schemaVersion).toBe(2);
    expect(exported.filename).toMatch(/^ciezary-kopia-\d{4}-\d{2}-\d{2}\.json$/);

    const imported = importAllData(exported.json);
    expect(imported.mode).toBe('full');
    expect(imported.plan).toEqual(plan);
    expect(imported.history).toEqual(history);
    expect(imported.settings).toEqual(settings);

    const loaded = loadState();
    expect(loaded.plan).toEqual(plan);
    expect(loaded.history).toEqual(history);
    expect(loaded.settings).toEqual(settings);
  });

  it('imports JSON exported from shared/Android into web and vice versa without data loss', () => {
    const sharedPlan = cloneSharedDefaultPlan();
    sharedPlan.warmupNote = 'Z Androida';
    const history = makeRichHistory();
    const settings = {
      theme: 'light',
      weightStep: 5,
      autoStartTimer: false,
      soundEnabled: true,
      viewMode: 'log',
    };

    // Android/shared -> Web
    const fromShared = buildSharedExportPayload({
      plan: sharedPlan,
      history,
      settings,
    });
    const webImported = importAllData(fromShared.json);
    expect(webImported.mode).toBe('full');
    expect(webImported.plan).toEqual(sharedPlan);
    expect(webImported.history).toEqual(history);
    expect(webImported.settings).toEqual(settings);

    // Web -> Android/shared
    const fromWeb = buildWebExportPayload({
      plan: webImported.plan,
      history: webImported.history,
      settings: webImported.settings,
    });
    const sharedImported = parseSharedImportJson(fromWeb.json);
    expect(sharedImported.mode).toBe('full');
    expect(sharedImported.plan).toEqual(sharedPlan);
    expect(sharedImported.history).toEqual(history);
    expect(sharedImported.settings).toEqual(settings);
  });

  it('supports { plan, history } without settings, wrapped { plan }, and bare { workouts }', () => {
    const existingHistory = makeRichHistory();
    const existingSettings = { ...DEFAULT_SETTINGS, theme: 'light', soundEnabled: false };
    saveHistory(existingHistory);
    saveSettings(existingSettings);

    const plan = cloneDefaultPlan();

    // Wrapped { plan } preserves existing localStorage history & settings
    const wrapped = importAllData(JSON.stringify({ plan }));
    expect(wrapped.mode).toBe('plan-only');
    expect(wrapped.history).toEqual(existingHistory);
    expect(wrapped.settings).toEqual(existingSettings);

    // Bare { workouts } preserves existing fallback history & settings
    const bare = importAllData(JSON.stringify(plan), {
      history: existingHistory,
      settings: existingSettings,
    });
    expect(bare.mode).toBe('plan-only');
    expect(bare.history).toEqual(existingHistory);
    expect(bare.settings).toEqual(existingSettings);

    // { plan, history } without settings keeps existing settings
    const noSettings = importAllData(
      JSON.stringify({
        plan: { ...plan, warmupNote: 'nowy plan' },
        history: [],
      }),
      { settings: existingSettings }
    );
    expect(noSettings.mode).toBe('full');
    expect(noSettings.plan.warmupNote).toBe('nowy plan');
    expect(noSettings.history).toEqual([]);
    expect(noSettings.settings).toEqual(existingSettings);
  });

  it('rejects malformed, invalid, oversized JSON and sanitizes history and settings', () => {
    expect(() => importAllData('{broken')).toThrow('Plik nie jest poprawnym formatem JSON.');
    for (const raw of ['null', '123', '[]']) {
      expect(() => importAllData(raw)).toThrow('Nieprawidłowa struktura pliku JSON.');
    }
    for (const bad of [
      {},
      { workouts: [] },
      { workouts: [{ id: '', exercises: [] }] },
      { workouts: [{ id: 'A' }] },
      { plan: { workouts: [{ id: 'A', exercises: null }] } },
    ]) {
      expect(() => importAllData(JSON.stringify(bad))).toThrow(
        'Brak poprawnego planu treningowego w pliku JSON.'
      );
    }
    expect(() => importAllData('a'.repeat(MAX_IMPORT_FILE_BYTES + 1))).toThrow(
      'Plik jest zbyt duży (maks. 5 MB).'
    );

    const plan = cloneDefaultPlan();
    const cleaned = importAllData(
      JSON.stringify({
        plan,
        settings: { theme: 'purple', weightStep: -10, viewMode: 'weird', soundEnabled: 'nope' },
        history: [
          null,
          { id: '', exercises: [] },
          {
            id: 'ses-ok',
            workoutId: 'A',
            workoutName: 'Trening A',
            date: '2026-12-28T10:00:00.000Z',
            durationMinutes: 'bad',
            exercises: [{ noSets: true }, { exerciseId: 'demo-a-4', sets: [] }],
          },
        ],
      })
    );
    expect(cleaned.settings).toEqual(DEFAULT_SETTINGS);
    expect(cleaned.history).toHaveLength(1);
    expect(cleaned.history[0].durationMinutes).toBeNull();
    expect(cleaned.history[0].exercises).toHaveLength(1);
  });
});
