import type {
  AppSettings,
  ExerciseHistoryEntry,
  ExportPayloadV2,
  GroupType,
  ImportResult,
  LastExerciseLog,
  PlanExercise,
  SectionGroup,
  SetRecord,
  TrainingPlan,
  WeightMode,
  WorkoutSession,
} from './types';

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  weightStep: 2.5,
  autoStartTimer: true,
  soundEnabled: true,
  viewMode: 'simple',
};

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function parseNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? round2(val) : null;
  const cleaned = String(val)
    .trim()
    .replace(',', '.')
    .replace(/[^0-9.\-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? round2(num) : null;
}

export function formatWeight(num: unknown): string {
  const n = typeof num === 'number' ? num : parseNumber(num);
  if (n === null || !Number.isFinite(n)) return '';
  return String(round2(n)).replace('.', ',');
}

export function getExerciseWeightMeta(exercise?: Partial<PlanExercise> | null): {
  weightMode: WeightMode;
  multiplier: number;
  barWeight: number;
} {
  const mode: WeightMode =
    exercise?.weightMode === 'pair' || exercise?.weightMode === 'barbell'
      ? exercise.weightMode
      : 'total';
  const multiplier = mode === 'pair' || mode === 'barbell' ? 2 : 1;
  const barWeight =
    mode === 'barbell'
      ? Math.max(0, round2(Number(exercise?.barWeight) || 0))
      : 0;
  return { weightMode: mode, multiplier, barWeight };
}

export function computeTotalWeight(
  weight: unknown,
  multiplier = 1,
  barWeight = 0
): number | null {
  const w = typeof weight === 'number' ? weight : parseNumber(weight);
  if (w === null || !Number.isFinite(w)) return null;
  const mult = Number(multiplier) > 0 ? Number(multiplier) : 1;
  const bar = Number(barWeight) > 0 ? Number(barWeight) : 0;
  return round2(w * mult + bar);
}

export function buildSetRecord(
  input: { weight?: unknown; reps?: unknown; done?: unknown },
  exercise?: Partial<PlanExercise> | null
): SetRecord {
  const w = parseNumber(input.weight);
  const { multiplier, barWeight } = getExerciseWeightMeta(exercise);
  const totalWeight = computeTotalWeight(w, multiplier, barWeight);
  return {
    weight: w,
    multiplier: w === null ? 1 : multiplier,
    barWeight: w === null ? 0 : barWeight,
    totalWeight,
    reps: String(input.reps ?? '').trim(),
    done: Boolean(input.done),
  };
}

export function getSetNumericWeight(set?: Partial<SetRecord> | null): number | null {
  if (!set) return null;
  return typeof set.weight === 'number' ? set.weight : parseNumber(set.weight);
}

export function getSetTotalWeight(set?: Partial<SetRecord> | null): number | null {
  if (!set) return null;
  if (typeof set.totalWeight === 'number' && Number.isFinite(set.totalWeight)) {
    return set.totalWeight;
  }
  return computeTotalWeight(
    getSetNumericWeight(set),
    Number(set.multiplier) || 1,
    Number(set.barWeight) || 0
  );
}

export function formatSetWeight(
  set?: Partial<SetRecord> | null,
  options: { includeTotal?: boolean } = {}
): string {
  const w = getSetNumericWeight(set);
  if (w === null) return '';
  const mult = Number(set?.multiplier) || 1;
  const bar = Number(set?.barWeight) || 0;
  const total = getSetTotalWeight(set);
  if (mult > 1 && bar > 0) {
    const base = `${mult}×${formatWeight(w)} + ${formatWeight(bar)} kg`;
    return options.includeTotal && total !== null
      ? `${base} (${formatWeight(total)} kg)`
      : base;
  }
  if (mult > 1) {
    const base = `${mult}×${formatWeight(w)} kg`;
    return options.includeTotal && total !== null
      ? `${base} (${formatWeight(total)} kg)`
      : base;
  }
  return `${formatWeight(w)} kg`;
}

export function hasSetContent(set?: Partial<SetRecord> | null): boolean {
  if (!set) return false;
  const w = set.weight;
  const r = set.reps;
  return (
    (w !== null && w !== undefined && String(w) !== '') ||
    (r !== null && r !== undefined && String(r) !== '')
  );
}

export function isValidPlan(plan: unknown): plan is TrainingPlan {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) return false;
  const p = plan as { workouts?: unknown };
  if (!Array.isArray(p.workouts) || p.workouts.length === 0) return false;
  return p.workouts.every((w) => {
    if (!w || typeof w !== 'object' || Array.isArray(w)) return false;
    const workout = w as { id?: unknown; exercises?: unknown };
    return (
      typeof workout.id === 'string' &&
      workout.id.trim().length > 0 &&
      Array.isArray(workout.exercises)
    );
  });
}

export function sanitizeImportedHistory(rawHistory: unknown[]): WorkoutSession[] {
  const sanitized: WorkoutSession[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const s = item as Record<string, unknown>;
    if (typeof s.id !== 'string' || s.id.trim().length === 0) continue;

    const rawExercises = Array.isArray(s.exercises) ? s.exercises : [];
    const exercises = rawExercises
      .filter(
        (ex): ex is Record<string, unknown> =>
          Boolean(ex) &&
          typeof ex === 'object' &&
          !Array.isArray(ex) &&
          Array.isArray((ex as Record<string, unknown>).sets)
      )
      .map((ex) => ({
        exerciseId: typeof ex.exerciseId === 'string' ? ex.exerciseId : '',
        code: typeof ex.code === 'string' ? ex.code : '',
        name: typeof ex.name === 'string' ? ex.name : '',
        sets: ex.sets as SetRecord[],
        note: typeof ex.note === 'string' ? ex.note : '',
      }));

    const durationRaw =
      typeof s.durationMinutes === 'number' && Number.isFinite(s.durationMinutes)
        ? s.durationMinutes
        : null;

    const session: WorkoutSession = {
      id: s.id,
      workoutId: typeof s.workoutId === 'string' ? s.workoutId : '',
      workoutName: typeof s.workoutName === 'string' ? s.workoutName : '',
      date: typeof s.date === 'string' ? s.date : '',
      durationMinutes: durationRaw,
      note: typeof s.note === 'string' ? s.note : '',
      exercises,
    };
    if (s.quickMode === true) {
      session.quickMode = true;
    }
    sanitized.push(session);
  }
  return sanitized;
}

export function normalizeWorkoutId(
  plan: TrainingPlan,
  preferredId?: string | null
): string {
  if (
    preferredId &&
    plan.workouts.some((w) => w.id === preferredId)
  ) {
    return preferredId;
  }
  return plan.workouts[0]?.id ?? 'A';
}

export function normalizeSettings(input?: Partial<AppSettings> | null): AppSettings {
  const theme = input?.theme === 'light' ? 'light' : 'dark';
  const viewMode = input?.viewMode === 'log' ? 'log' : 'simple';
  const rawStep = Number(input?.weightStep);
  const weightStep =
    Number.isFinite(rawStep) && rawStep > 0 && rawStep <= 50 ? round2(rawStep) : DEFAULT_SETTINGS.weightStep;
  return {
    theme,
    weightStep,
    autoStartTimer:
      typeof input?.autoStartTimer === 'boolean'
        ? input.autoStartTimer
        : DEFAULT_SETTINGS.autoStartTimer,
    soundEnabled:
      typeof input?.soundEnabled === 'boolean'
        ? input.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    viewMode,
  };
}

export function buildExportPayload(input: {
  plan: TrainingPlan;
  history: WorkoutSession[];
  settings: AppSettings;
}): { filename: string; json: string; payload: ExportPayloadV2 } {
  const now = new Date();
  const payload: ExportPayloadV2 = {
    app: 'ciezary',
    schemaVersion: 2,
    exportedAt: now.toISOString(),
    plan: input.plan,
    history: input.history,
    settings: input.settings,
  };
  const stamp = now.toISOString().slice(0, 10);
  return {
    filename: `ciezary-kopia-${stamp}.json`,
    json: JSON.stringify(payload, null, 2),
    payload,
  };
}

export function parseAndValidateImportJson(
  jsonString: string,
  fallback: { history?: WorkoutSession[]; settings?: AppSettings } = {}
): ImportResult {
  if (jsonString.length > MAX_IMPORT_FILE_BYTES) {
    throw new Error('Plik jest zbyt duży (maks. 5 MB).');
  }
  let data: unknown;
  try {
    data = JSON.parse(jsonString);
  } catch {
    throw new Error('Plik nie jest poprawnym formatem JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Nieprawidłowa struktura pliku JSON.');
  }

  const record = data as {
    plan?: unknown;
    history?: unknown;
    settings?: unknown;
    workouts?: unknown;
  };

  const candidatePlan = isValidPlan(record.plan)
    ? record.plan
    : isValidPlan(record)
      ? record
      : null;
  if (!candidatePlan) {
    throw new Error('Brak poprawnego planu treningowego w pliku JSON.');
  }

  const hasHistory = Array.isArray(record.history);
  if (hasHistory) {
    const baseSettings = fallback.settings
      ? normalizeSettings(fallback.settings)
      : { ...DEFAULT_SETTINGS };
    const nextSettings =
      record.settings && typeof record.settings === 'object' && !Array.isArray(record.settings)
        ? normalizeSettings({
            ...baseSettings,
            ...(record.settings as Partial<AppSettings>),
          })
        : baseSettings;
    return {
      plan: candidatePlan,
      history: sanitizeImportedHistory(record.history as unknown[]),
      settings: nextSettings,
      mode: 'full',
    };
  }

  return {
    plan: candidatePlan,
    history: Array.isArray(fallback.history) ? fallback.history : [],
    settings: fallback.settings
      ? normalizeSettings(fallback.settings)
      : { ...DEFAULT_SETTINGS },
    mode: 'plan-only',
  };
}

export function getLastWorkoutDate(
  history: WorkoutSession[],
  workoutId: string
): string | null {
  if (!Array.isArray(history)) return null;
  const match = history.find((s) => s.workoutId === workoutId);
  return match ? match.date : null;
}

export function getLastExerciseLog(
  history: WorkoutSession[],
  exerciseId: string
): LastExerciseLog | null {
  if (!Array.isArray(history)) return null;
  for (const session of history) {
    if (!Array.isArray(session.exercises)) continue;
    const entry = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (!entry || !Array.isArray(entry.sets)) continue;
    if (entry.sets.some(hasSetContent)) {
      return {
        date: session.date,
        workoutId: session.workoutId,
        sets: entry.sets,
        note: entry.note || '',
      };
    }
  }
  return null;
}

export function getExerciseHistory(
  history: WorkoutSession[],
  exerciseId: string
): ExerciseHistoryEntry[] {
  if (!Array.isArray(history)) return [];
  const results: ExerciseHistoryEntry[] = [];
  for (const session of history) {
    if (!Array.isArray(session.exercises)) continue;
    const entry = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (!entry || !Array.isArray(entry.sets)) continue;
    const nonEmpty = entry.sets.filter(hasSetContent);
    if (nonEmpty.length === 0) continue;
    results.push({
      sessionId: session.id,
      date: session.date,
      workoutId: session.workoutId,
      workoutName: session.workoutName,
      sets: nonEmpty,
      note: entry.note || '',
    });
  }
  return results;
}

export function toLocalDateKey(iso?: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildQuickExerciseLogHistory(
  input: {
    workoutId: string;
    workoutName: string;
    exercise: PlanExercise;
    weight: unknown;
    repsText: string;
    note: string;
    nowIso?: string;
  },
  currentHistory: WorkoutSession[]
): { history: WorkoutSession[]; updatedSession: WorkoutSession } {
  const cleanReps = String(input.repsText ?? '').trim();
  const cleanNote = String(input.note ?? '').trim();

  let sets: SetRecord[];
  if (cleanReps && /[,/]/.test(cleanReps)) {
    const parts = cleanReps
      .split(/[,/]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    sets =
      parts.length > 0
        ? parts.map((r) =>
            buildSetRecord({ weight: input.weight, reps: r, done: true }, input.exercise)
          )
        : [buildSetRecord({ weight: input.weight, reps: '', done: true }, input.exercise)];
  } else {
    sets = [
      buildSetRecord(
        { weight: input.weight, reps: cleanReps, done: true },
        input.exercise
      ),
    ];
  }

  const entry = {
    exerciseId: input.exercise.id,
    code: input.exercise.code || '',
    name: input.exercise.name,
    sets,
    note: cleanNote,
  };

  const nowIso = input.nowIso ?? new Date().toISOString();
  const todayKey = toLocalDateKey(nowIso);
  const history = Array.isArray(currentHistory)
    ? currentHistory.map((s) => ({
        ...s,
        exercises: Array.isArray(s.exercises) ? [...s.exercises] : [],
      }))
    : [];

  const existingIdx = history.findIndex(
    (s) => s.workoutId === input.workoutId && toLocalDateKey(s.date) === todayKey
  );

  let updatedSession: WorkoutSession;
  if (existingIdx !== -1) {
    const session = history[existingIdx];
    const exIdx = session.exercises.findIndex(
      (e) => e.exerciseId === input.exercise.id
    );
    if (exIdx !== -1) {
      session.exercises[exIdx] = entry;
    } else {
      session.exercises.push(entry);
    }
    session.date = nowIso;
    history.splice(existingIdx, 1);
    history.unshift(session);
    updatedSession = session;
  } else {
    updatedSession = {
      id: generateId('ses'),
      workoutId: input.workoutId,
      workoutName: input.workoutName,
      date: nowIso,
      durationMinutes: null,
      note: '',
      quickMode: true,
      exercises: [entry],
    };
    history.unshift(updatedSession);
  }

  return { history, updatedSession };
}

export function groupWorkoutBySections(exercises: PlanExercise[]): SectionGroup[] {
  const sections: SectionGroup[] = [];
  for (const ex of exercises || []) {
    const sectionName = ex.section || 'Ćwiczenia';
    let section = sections[sections.length - 1];
    if (!section || section.name !== sectionName) {
      section = { name: sectionName, rir: ex.sectionRir || '', items: [] };
      sections.push(section);
    } else if (!section.rir && ex.sectionRir) {
      section.rir = ex.sectionRir;
    }

    if (ex.groupId) {
      const lastItem = section.items[section.items.length - 1];
      if (lastItem && lastItem.kind === 'group' && lastItem.groupId === ex.groupId) {
        lastItem.exercises.push(ex);
        if (!lastItem.groupRestAfter && ex.groupRestAfter) {
          lastItem.groupRestAfter = ex.groupRestAfter;
        }
        if (!lastItem.groupRestSeconds && ex.groupRestSeconds) {
          lastItem.groupRestSeconds = ex.groupRestSeconds;
        }
      } else {
        const groupType: GroupType =
          ex.groupType === 'superseria' ? 'superseria' : 'obwod';
        section.items.push({
          kind: 'group',
          groupId: ex.groupId,
          groupType,
          groupRestAfter: ex.groupRestAfter || '',
          groupRestSeconds: ex.groupRestSeconds || 0,
          exercises: [ex],
        });
      }
    } else {
      section.items.push({ kind: 'single', exercise: ex });
    }
  }
  return sections;
}

export function formatPolishSets(label: string | number | null | undefined): string {
  const clean = String(label ?? '').trim();
  if (!clean) return '—';
  if (/seri/i.test(clean)) return clean;
  const nums = clean.match(/\d+/g);
  const last = nums ? Number(nums[nums.length - 1]) : NaN;
  if (!Number.isFinite(last)) return `${clean} serie`;
  if (clean === '1') return '1 seria';
  const mod10 = last % 10;
  const mod100 = last % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return `${clean} serie`;
  }
  return `${clean} serii`;
}

export function formatQuickWeightSummary(
  lastLog: LastExerciseLog | null,
  trackWeight: boolean
): { hasWeight: boolean; text: string; isEmpty?: boolean } {
  if (!trackWeight) return { hasWeight: false, text: '' };
  if (!lastLog || !Array.isArray(lastLog.sets)) {
    return { hasWeight: true, text: 'ustaw kg', isEmpty: true };
  }
  const weighted = lastLog.sets.filter((s) => getSetNumericWeight(s) !== null);
  if (weighted.length === 0) {
    return { hasWeight: true, text: 'ustaw kg', isEmpty: true };
  }
  const uniqueLabels = [...new Set(weighted.map((s) => formatSetWeight(s, { includeTotal: false })))];
  if (uniqueLabels.length === 1) {
    return { hasWeight: true, text: uniqueLabels[0] };
  }
  const first = formatSetWeight(weighted[0], { includeTotal: false });
  const last = formatSetWeight(weighted[weighted.length - 1], { includeTotal: false });
  if (first === last) return { hasWeight: true, text: first };
  return { hasWeight: true, text: `${first} → ${last}` };
}

export function formatLastSetSummary(
  sets: SetRecord[] | null | undefined,
  trackWeight: boolean
): string {
  if (!Array.isArray(sets) || sets.length === 0) return '';
  const nonEmpty = sets.filter(hasSetContent);
  if (nonEmpty.length === 0) return '';
  if (!trackWeight) {
    const reps = nonEmpty.map((s) => s.reps).filter(Boolean);
    return reps.length ? reps.join(', ') : '';
  }
  const formatted = nonEmpty.map((s) => {
    const w = formatSetWeight(s, { includeTotal: false });
    if (w && s.reps) return `${w}×${s.reps}`;
    return w || String(s.reps || '');
  });
  return formatted.filter(Boolean).join(', ');
}

export function formatTotalPreviewText(
  rawVal: unknown,
  weightMode: WeightMode,
  barWeight: number
): string {
  const num = parseNumber(rawVal);
  if (num === null) return '';
  if (weightMode === 'pair') {
    const total = computeTotalWeight(num, 2, 0);
    return total !== null ? `Łącznie: ${formatWeight(total)} kg` : '';
  }
  if (weightMode === 'barbell') {
    const bar = Math.max(0, round2(Number(barWeight) || 0));
    const total = computeTotalWeight(num, 2, bar);
    return total !== null ? `Łącznie z gryfem: ${formatWeight(total)} kg` : '';
  }
  return '';
}

export function formatSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' });
}

export function formatFullDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pl-PL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startD = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startNow.getTime() - startD.getTime()) / 86400000);
  if (diffDays <= 0) return 'dziś';
  if (diffDays === 1) return 'wczoraj';
  if (diffDays < 7) return `${diffDays} dni temu`;
  return formatShortDate(iso);
}

export function getDefaultRepNumber(repRange: string | null | undefined): string {
  const match = String(repRange || '').match(/\d+/);
  return match ? match[0] : '';
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizeExternalUrl(raw: string | null | undefined): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getQuickWeightLabel(weightMode: WeightMode, barWeight: number): string {
  if (weightMode === 'pair') return 'Ciężar (1 strona / sztuka)';
  if (weightMode === 'barbell') {
    const bar = Math.max(0, round2(Number(barWeight) || 0));
    return bar > 0
      ? `Talerze na stronę (gryf ${formatWeight(bar)} kg)`
      : 'Talerze na stronę (bez gryfu)';
  }
  return 'Ciężar (kg)';
}
