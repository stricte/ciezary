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
  groupWorkoutBySections,
  parseAndValidateImportJson,
  sanitizeExternalUrl,
  type PlanExercise,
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

  it('supports full backup and plan-only JSON import (schemaVersion 2)', () => {
    const plan = cloneDefaultPlan();
    const exported = buildExportPayload({
      plan,
      history: [],
      settings: { ...DEFAULT_SETTINGS, theme: 'light', weightStep: 5 },
    });
    expect(exported.payload.schemaVersion).toBe(2);

    const full = parseAndValidateImportJson(exported.json);
    expect(full.mode).toBe('full');
    expect(full.settings.theme).toBe('light');
    expect(full.settings.weightStep).toBe(5);

    const planOnly = parseAndValidateImportJson(JSON.stringify(plan), {
      history: [
        {
          id: 'ses-1',
          workoutId: 'A',
          workoutName: 'Trening A',
          date: '2026-12-20T12:00:00.000Z',
          durationMinutes: 45,
          note: '',
          exercises: [],
        },
      ],
      settings: { ...DEFAULT_SETTINGS, soundEnabled: false },
    });
    expect(planOnly.mode).toBe('plan-only');
    expect(planOnly.history).toHaveLength(1);
    expect(planOnly.settings.soundEnabled).toBe(false);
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
