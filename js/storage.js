import { cloneDefaultPlan, createEmptyPlan } from './default-plan.js';

const KEYS = {
  plan: 'ciezary_v1_plan',
  history: 'ciezary_v1_history',
  drafts: 'ciezary_v1_activeDrafts',
  settings: 'ciezary_v1_settings'
};

export const DEFAULT_SETTINGS = {
  theme: 'dark',
  weightStep: 2.5,
  autoStartTimer: true,
  soundEnabled: true,
  viewMode: 'simple'
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn('Nie udało się zapisać do localStorage:', err);
    return false;
  }
}

export function loadState() {
  const plan = safeRead(KEYS.plan, null);
  const history = safeRead(KEYS.history, []);
  const drafts = safeRead(KEYS.drafts, {});
  const savedSettings = safeRead(KEYS.settings, {});

  return {
    plan: isValidPlan(plan) ? plan : cloneDefaultPlan(),
    history: Array.isArray(history) ? history : [],
    drafts: drafts && typeof drafts === 'object' ? drafts : {},
    settings: { ...DEFAULT_SETTINGS, ...(savedSettings || {}) }
  };
}

function isValidPlan(plan) {
  return (
    plan &&
    typeof plan === 'object' &&
    Array.isArray(plan.workouts) &&
    plan.workouts.length > 0
  );
}

export function savePlan(plan) {
  return safeWrite(KEYS.plan, plan);
}

export function saveSettings(settings) {
  return safeWrite(KEYS.settings, settings);
}

export function saveHistory(history) {
  return safeWrite(KEYS.history, history);
}

export function getDraft(workoutId) {
  const drafts = safeRead(KEYS.drafts, {});
  return drafts && typeof drafts === 'object' ? drafts[workoutId] || null : null;
}

export function saveDraft(workoutId, draft) {
  const drafts = safeRead(KEYS.drafts, {});
  const next = drafts && typeof drafts === 'object' ? { ...drafts } : {};
  next[workoutId] = draft;
  return safeWrite(KEYS.drafts, next);
}

export function clearDraft(workoutId) {
  const drafts = safeRead(KEYS.drafts, {});
  if (!drafts || typeof drafts !== 'object') return;
  const next = { ...drafts };
  delete next[workoutId];
  safeWrite(KEYS.drafts, next);
}

export function saveCompletedSession(session, currentHistory) {
  const history = Array.isArray(currentHistory)
    ? [...currentHistory]
    : safeRead(KEYS.history, []);
  history.unshift(session);
  saveHistory(history);
  clearDraft(session.workoutId);
  return history;
}

export function deleteSession(sessionId, currentHistory) {
  const history = Array.isArray(currentHistory)
    ? currentHistory.filter((s) => s.id !== sessionId)
    : safeRead(KEYS.history, []).filter((s) => s.id !== sessionId);
  saveHistory(history);
  return history;
}

export function getLastWorkoutDate(history, workoutId) {
  if (!Array.isArray(history)) return null;
  const match = history.find((s) => s.workoutId === workoutId);
  return match ? match.date : null;
}

export function getLastExerciseLog(history, exerciseId) {
  if (!Array.isArray(history)) return null;
  for (const session of history) {
    if (!Array.isArray(session.exercises)) continue;
    const entry = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (!entry || !Array.isArray(entry.sets)) continue;
    const hasContent = entry.sets.some(
      (s) =>
        (s.weight !== '' && s.weight !== null && s.weight !== undefined) ||
        (s.reps !== '' && s.reps !== null && s.reps !== undefined)
    );
    if (hasContent) {
      return {
        date: session.date,
        workoutId: session.workoutId,
        sets: entry.sets,
        note: entry.note || ''
      };
    }
  }
  return null;
}

export function getExerciseHistory(history, exerciseId) {
  if (!Array.isArray(history)) return [];
  const results = [];
  for (const session of history) {
    if (!Array.isArray(session.exercises)) continue;
    const entry = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (!entry || !Array.isArray(entry.sets)) continue;
    const nonEmpty = entry.sets.filter(
      (s) =>
        (s.weight !== '' && s.weight !== null && s.weight !== undefined) ||
        (s.reps !== '' && s.reps !== null && s.reps !== undefined)
    );
    if (nonEmpty.length === 0) continue;
    results.push({
      sessionId: session.id,
      date: session.date,
      workoutId: session.workoutId,
      workoutName: session.workoutName,
      sets: nonEmpty,
      note: entry.note || ''
    });
  }
  return results; // newest first
}

const MULT_WEIGHT_RE = /^(\d+)\s*([x×])\s*([0-9]+(?:[.,][0-9]+)?)$/i;

export function parseWeight(val) {
  if (val === null || val === undefined) return null;
  const raw = String(val).trim();
  const multMatch = raw.match(MULT_WEIGHT_RE);
  if (multMatch) {
    const count = Number.parseInt(multMatch[1], 10);
    const perUnit = Number.parseFloat(multMatch[3].replace(',', '.'));
    return Number.isFinite(count) && Number.isFinite(perUnit) ? count * perUnit : null;
  }
  const cleaned = raw.replace(',', '.').replace(/[^0-9.\-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function formatWeight(num) {
  if (num === null || num === undefined || !Number.isFinite(num)) return '';
  const rounded = Math.round(num * 100) / 100;
  return String(rounded).replace('.', ',');
}

export function stepWeightValue(rawVal, dir, step) {
  const raw = String(rawVal ?? '').trim();
  const multMatch = raw.match(MULT_WEIGHT_RE);
  if (multMatch) {
    const count = multMatch[1];
    const sep = multMatch[2];
    const perUnit = Number.parseFloat(multMatch[3].replace(',', '.')) || 0;
    const nextUnit = Math.max(0, Math.round((perUnit + dir * step) * 100) / 100);
    return `${count}${sep}${formatWeight(nextUnit)}`;
  }
  const current = parseWeight(raw) ?? 0;
  const nextVal = Math.max(0, Math.round((current + dir * step) * 100) / 100);
  return formatWeight(nextVal);
}

export function exportAllData({ plan, history, settings }) {
  const payload = {
    app: 'ciezary',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    plan,
    history,
    settings
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ciezary-kopia-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importAllData(jsonString, fallback = {}) {
  let data;
  try {
    data = JSON.parse(jsonString);
  } catch {
    throw new Error('Plik nie jest poprawnym formatem JSON.');
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Nieprawidłowa struktura pliku JSON.');
  }

  // Allow full backup ({ plan, history, settings }), wrapped plan ({ plan }), or bare plan ({ workouts })
  const candidatePlan = isValidPlan(data.plan) ? data.plan : isValidPlan(data) ? data : null;
  if (!candidatePlan) {
    throw new Error('Brak poprawnego planu treningowego w pliku JSON.');
  }

  const hasHistory = Array.isArray(data.history);
  if (hasHistory) {
    const baseSettings =
      fallback.settings && typeof fallback.settings === 'object'
        ? fallback.settings
        : { ...DEFAULT_SETTINGS, ...(safeRead(KEYS.settings, {}) || {}) };
    const nextSettings =
      data.settings && typeof data.settings === 'object'
        ? { ...DEFAULT_SETTINGS, ...data.settings }
        : { ...DEFAULT_SETTINGS, ...baseSettings };
    savePlan(candidatePlan);
    saveHistory(data.history);
    saveSettings(nextSettings);
    return {
      plan: candidatePlan,
      history: data.history,
      settings: nextSettings,
      mode: 'full'
    };
  }

  // Plan-only import: preserve existing history and settings
  savePlan(candidatePlan);
  return {
    plan: candidatePlan,
    history: Array.isArray(fallback.history) ? fallback.history : safeRead(KEYS.history, []),
    settings:
      fallback.settings && typeof fallback.settings === 'object'
        ? fallback.settings
        : { ...DEFAULT_SETTINGS, ...(safeRead(KEYS.settings, {}) || {}) },
    mode: 'plan-only'
  };
}

export function resetPlanToDefault() {
  const plan = cloneDefaultPlan();
  savePlan(plan);
  return plan;
}

export function clearPlanToEmpty() {
  const plan = createEmptyPlan();
  savePlan(plan);
  safeWrite(KEYS.drafts, {});
  return plan;
}

function toLocalDateKey(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function saveQuickExerciseLog(
  { workoutId, workoutName, exercise, weight, repsText, note },
  currentHistory
) {
  const cleanWeight = String(weight ?? '').trim();
  const cleanReps = String(repsText ?? '').trim();
  const cleanNote = String(note ?? '').trim();

  let sets;
  if (cleanReps && /[,/]/.test(cleanReps)) {
    const parts = cleanReps
      .split(/[,/]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    sets =
      parts.length > 0
        ? parts.map((r) => ({ weight: cleanWeight, reps: r, done: true }))
        : [{ weight: cleanWeight, reps: '', done: true }];
  } else {
    sets = [{ weight: cleanWeight, reps: cleanReps, done: true }];
  }

  const entry = {
    exerciseId: exercise.id,
    code: exercise.code || '',
    name: exercise.name,
    sets,
    note: cleanNote
  };

  const nowIso = new Date().toISOString();
  const todayKey = toLocalDateKey(nowIso);
  const history = Array.isArray(currentHistory)
    ? currentHistory.map((s) => ({
        ...s,
        exercises: Array.isArray(s.exercises) ? [...s.exercises] : []
      }))
    : safeRead(KEYS.history, []);

  const existingIdx = history.findIndex(
    (s) => s.workoutId === workoutId && toLocalDateKey(s.date) === todayKey
  );

  if (existingIdx !== -1) {
    const session = history[existingIdx];
    const exIdx = session.exercises.findIndex((e) => e.exerciseId === exercise.id);
    if (exIdx !== -1) {
      session.exercises[exIdx] = entry;
    } else {
      session.exercises.push(entry);
    }
    session.date = nowIso;
    // Keep most recently updated session near top
    history.splice(existingIdx, 1);
    history.unshift(session);
  } else {
    history.unshift({
      id: `ses-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      workoutId,
      workoutName,
      date: nowIso,
      durationMinutes: null,
      note: '',
      quickMode: true,
      exercises: [entry]
    });
  }

  saveHistory(history);
  return history;
}
