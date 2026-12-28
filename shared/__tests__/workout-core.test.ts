import { describe, expect, it } from 'vitest';
import {
  buildExportPayload,
  buildQuickExerciseLogHistory,
  buildSetRecord,
  cloneDefaultPlan,
  computeTotalWeight,
  DEFAULT_SETTINGS,
  formatPolishSets,
  formatQuickWeightSummary,
  formatSetWeight,
  getExerciseHistory,
  getLastExerciseLog,
  getSetTotalWeight,
  groupWorkoutBySections,
  MAX_IMPORT_FILE_BYTES,
  parseAndValidateImportJson,
  sanitizeExternalUrl,
  type AppSettings,
  type PlanExercise,
  type WorkoutSession,
} from '../index';

const barbellExercise: PlanExercise = {
  id: 'ex-squat',
  code: '1',
  name: 'Przysiad',
  section: 'Ćwiczenie główne',
  sectionRir: 'RIR 2',
  groupId: null,
  groupType: null,
  groupRestAfter: null,
  groupRestSeconds: 0,
  setsCount: 3,
  setsLabel: '3',
  repRange: '5–8',
  restText: 'przerwa 2 min',
  restSeconds: 120,
  notes: '',
  videoUrl: '',
  trackWeight: true,
  weightMode: 'barbell',
  barWeight: 20,
};

const pairExercise: PlanExercise = {
  ...barbellExercise,
  id: 'ex-curl',
  weightMode: 'pair',
  barWeight: 0,
};

function makeRichHistory(): WorkoutSession[] {
  return [
    {
      id: 'ses-newest',
      workoutId: 'A',
      workoutName: 'Trening A — Siła',
      date: '2026-12-28T18:30:00.000Z',
      durationMinutes: 55,
      note: 'Świetne tempo, łokcie stabilnie.',
      quickMode: true,
      exercises: [
        {
          exerciseId: 'demo-a-2',
          code: '2',
          name: 'Przysiad ze sztangą',
          sets: [
            { weight: 30, multiplier: 2, barWeight: 20, totalWeight: 80, reps: '8', done: true },
            { weight: 30, multiplier: 2, barWeight: 20, totalWeight: 80, reps: '7', done: true },
          ],
          note: 'głęboko i równo',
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
    {
      id: 'ses-older',
      workoutId: 'B',
      workoutName: 'Trening B — Grzbiet',
      date: '2026-12-24T16:00:00.000Z',
      durationMinutes: null,
      note: '',
      exercises: [
        {
          exerciseId: 'demo-b-3',
          code: '3',
          name: 'Ściąganie drążka wyciągu górnego',
          sets: [
            { weight: 52.5, multiplier: 1, barWeight: 0, totalWeight: 52.5, reps: '10', done: false },
          ],
          note: 'pauza na dole',
        },
      ],
    },
  ];
}

describe('shared workout-core', () => {
  it('computes and formats barbell and pair weights cleanly', () => {
    expect(computeTotalWeight(25, 2, 20)).toBe(70);
    expect(computeTotalWeight(12.5, 2, 0)).toBe(25);

    const barbellSet = buildSetRecord({ weight: '20', reps: '8', done: true }, barbellExercise);
    expect(barbellSet).toEqual({
      weight: 20,
      multiplier: 2,
      barWeight: 20,
      totalWeight: 60,
      reps: '8',
      done: true,
    });
    expect(formatSetWeight(barbellSet)).toBe('2×20 + 20 kg');
    expect(formatSetWeight(barbellSet, { includeTotal: true })).toBe('2×20 + 20 kg (60 kg)');

    const pairSet = buildSetRecord({ weight: '12,5', reps: '10', done: true }, pairExercise);
    expect(pairSet.totalWeight).toBe(25);
    expect(formatSetWeight(pairSet)).toBe('2×12,5 kg');
    expect(formatSetWeight(pairSet, { includeTotal: true })).toBe('2×12,5 kg (25 kg)');
  });

  it('merges same-day quick logs into one session and starts a new one next day', () => {
    const first = buildQuickExerciseLogHistory(
      {
        workoutId: 'A',
        workoutName: 'Trening A',
        exercise: barbellExercise,
        weight: 30,
        repsText: '8, 7, 6',
        note: 'dobrze',
        nowIso: '2026-12-28T10:00:00.000Z',
      },
      []
    );
    expect(first.history).toHaveLength(1);
    expect(first.history[0].exercises[0].sets).toHaveLength(3);

    const second = buildQuickExerciseLogHistory(
      {
        workoutId: 'A',
        workoutName: 'Trening A',
        exercise: pairExercise,
        weight: 12.5,
        repsText: '12',
        note: '',
        nowIso: '2026-12-28T10:15:00.000Z',
      },
      first.history
    );
    expect(second.history).toHaveLength(1);
    expect(second.history[0].exercises).toHaveLength(2);

    const third = buildQuickExerciseLogHistory(
      {
        workoutId: 'A',
        workoutName: 'Trening A',
        exercise: barbellExercise,
        weight: 32.5,
        repsText: '6',
        note: '',
        nowIso: '2026-12-29T10:00:00.000Z',
      },
      second.history
    );
    expect(third.history).toHaveLength(2);
    expect(third.history[0].exercises[0].sets[0].weight).toBe(32.5);
  });

  it('round-trips full backup JSON with rich non-empty history, Polish text, and all weight modes', () => {
    const plan = cloneDefaultPlan();
    plan.warmupNote = 'Wiosła 6 min — rozgrzewka barków';
    const history = makeRichHistory();
    const settings: AppSettings = {
      theme: 'light',
      weightStep: 1.25,
      autoStartTimer: false,
      soundEnabled: false,
      viewMode: 'log',
    };

    const exported = buildExportPayload({ plan, history, settings });
    expect(exported.payload.app).toBe('ciezary');
    expect(exported.payload.schemaVersion).toBe(2);
    expect(exported.filename).toMatch(/^ciezary-kopia-\d{4}-\d{2}-\d{2}\.json$/);

    const imported = parseAndValidateImportJson(exported.json);
    expect(imported.mode).toBe('full');
    expect(imported.plan).toEqual(plan);
    expect(imported.history).toEqual(history);
    expect(imported.settings).toEqual(settings);
  });

  it('supports { plan, history } without settings, wrapped { plan }, and bare { workouts }', () => {
    const plan = cloneDefaultPlan();
    const history = makeRichHistory();
    const fallbackSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      theme: 'light',
      soundEnabled: false,
    };

    const withoutSettings = parseAndValidateImportJson(
      JSON.stringify({ app: 'ciezary', schemaVersion: 2, plan, history }),
      { settings: fallbackSettings }
    );
    expect(withoutSettings.mode).toBe('full');
    expect(withoutSettings.history).toEqual(history);
    expect(withoutSettings.settings).toEqual(fallbackSettings);

    const wrappedPlanOnly = parseAndValidateImportJson(JSON.stringify({ plan }), {
      history,
      settings: fallbackSettings,
    });
    expect(wrappedPlanOnly.mode).toBe('plan-only');
    expect(wrappedPlanOnly.plan).toEqual(plan);
    expect(wrappedPlanOnly.history).toEqual(history);
    expect(wrappedPlanOnly.settings).toEqual(fallbackSettings);

    const barePlanOnly = parseAndValidateImportJson(JSON.stringify(plan), {
      history,
      settings: fallbackSettings,
    });
    expect(barePlanOnly.mode).toBe('plan-only');
    expect(barePlanOnly.history).toEqual(history);
    expect(barePlanOnly.settings).toEqual(fallbackSettings);
  });

  it('normalizes invalid settings values during import', () => {
    const plan = cloneDefaultPlan();
    const json = JSON.stringify({
      plan,
      history: [],
      settings: {
        theme: 'neon-pink',
        viewMode: 'compact',
        weightStep: -5,
        autoStartTimer: 'yes',
        soundEnabled: 0,
      },
    });
    const imported = parseAndValidateImportJson(json);
    expect(imported.settings).toEqual(DEFAULT_SETTINGS);

    const hugeStep = parseAndValidateImportJson(
      JSON.stringify({ plan, history: [], settings: { weightStep: 999 } })
    );
    expect(hugeStep.settings.weightStep).toBe(DEFAULT_SETTINGS.weightStep);
  });

  it('rejects malformed JSON, non-object roots, invalid plans, and oversized files', () => {
    const plan = cloneDefaultPlan();
    expect(() => parseAndValidateImportJson('{broken')).toThrow(
      'Plik nie jest poprawnym formatem JSON.'
    );
    for (const raw of ['null', '123', '"text"', '[]']) {
      expect(() => parseAndValidateImportJson(raw)).toThrow(
        'Nieprawidłowa struktura pliku JSON.'
      );
    }
    for (const bad of [
      {},
      { workouts: [] },
      { plan: { workouts: [] } },
      { workouts: [{ id: '', exercises: [] }] },
      { workouts: [{ id: 'A' }] },
      { plan: { workouts: [{ id: 'A', exercises: 'not-array' }] } },
    ]) {
      expect(() => parseAndValidateImportJson(JSON.stringify(bad))).toThrow(
        'Brak poprawnego planu treningowego w pliku JSON.'
      );
    }

    const oversized = 'x'.repeat(MAX_IMPORT_FILE_BYTES + 1);
    expect(() => parseAndValidateImportJson(oversized)).toThrow(
      'Plik jest zbyt duży (maks. 5 MB).'
    );

    const mixedHistory = parseAndValidateImportJson(
      JSON.stringify({
        plan,
        history: [
          null,
          'bad',
          [],
          { id: '', exercises: [] },
          {
            id: 'ses-valid',
            workoutId: 'A',
            workoutName: 'Trening A',
            date: '2026-12-20T10:00:00.000Z',
            durationMinutes: 'invalid',
            exercises: [
              null,
              { exerciseId: 'no-sets' },
              {
                exerciseId: 'demo-a-4',
                code: '4',
                name: 'Wiosłowanie',
                sets: [{ weight: 20, multiplier: 1, barWeight: 0, totalWeight: 20, reps: '10', done: true }],
              },
            ],
          },
        ],
      })
    );
    expect(mixedHistory.history).toHaveLength(1);
    expect(mixedHistory.history[0].durationMinutes).toBeNull();
    expect(mixedHistory.history[0].exercises).toHaveLength(1);
    expect(mixedHistory.history[0].exercises[0].note).toBe('');
  });

  it('handles legacy/minimal history sets with string weights and missing totalWeight', () => {
    const plan = cloneDefaultPlan();
    const legacyJson = JSON.stringify({
      plan,
      history: [
        {
          id: 'ses-legacy',
          workoutId: 'A',
          workoutName: 'Trening A',
          date: '2026-11-01T12:00:00.000Z',
          exercises: [
            {
              exerciseId: 'demo-a-5a',
              code: '5A',
              name: 'Uginanie ramion',
              sets: [{ weight: '12,5', multiplier: 2, reps: '10', done: true }],
            },
          ],
        },
      ],
    });
    const imported = parseAndValidateImportJson(legacyJson);
    const last = getLastExerciseLog(imported.history, 'demo-a-5a');
    expect(last).not.toBeNull();
    expect(getSetTotalWeight(last?.sets[0])).toBe(25);
    expect(formatSetWeight(last?.sets[0], { includeTotal: true })).toBe('2×12,5 kg (25 kg)');
    expect(getExerciseHistory(imported.history, 'demo-a-5a')).toHaveLength(1);
  });

  it('sanitizes external URLs and rejects javascript/data schemes', () => {
    expect(sanitizeExternalUrl('https://youtu.be/abc123')).toBe('https://youtu.be/abc123');
    expect(sanitizeExternalUrl('http://example.com/v')).toBe('http://example.com/v');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,hi')).toBeNull();
    expect(sanitizeExternalUrl('not-a-url')).toBeNull();
  });

  it('groups workout exercises by sections and obwod/superseria groups', () => {
    const plan = cloneDefaultPlan();
    const sections = groupWorkoutBySections(plan.workouts[0].exercises);
    expect(sections.length).toBeGreaterThanOrEqual(4);
    expect(sections[0].items[0].kind).toBe('group');
    if (sections[0].items[0].kind === 'group') {
      expect(sections[0].items[0].exercises).toHaveLength(2);
    }
    expect(formatPolishSets('1')).toBe('1 seria');
    expect(formatPolishSets('2')).toBe('2 serie');
    expect(formatPolishSets('5')).toBe('5 serii');
    expect(formatQuickWeightSummary(null, true).isEmpty).toBe(true);
    expect(formatQuickWeightSummary(null, false).hasWeight).toBe(false);
  });
});
