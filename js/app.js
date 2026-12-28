import { STANDARD_SECTIONS } from './default-plan.js';
import {
  loadState,
  savePlan,
  saveSettings,
  saveDraft,
  clearDraft,
  saveCompletedSession,
  deleteSession,
  getLastWorkoutDate,
  getLastExerciseLog,
  getExerciseHistory,
  parseNumber,
  formatWeight,
  round2,
  getExerciseWeightMeta,
  computeTotalWeight,
  buildSetRecord,
  getSetNumericWeight,
  getSetTotalWeight,
  formatSetWeight,
  exportAllData,
  importAllData,
  resetPlanToDefault,
  clearPlanToEmpty,
  saveQuickExerciseLog
} from './storage.js';
import { RestTimer, formatSeconds } from './timer.js';

// ---------- SVG Icons ----------
const ICONS = {
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15.5 14"></polyline></svg>`,
  chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`,
  video: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`,
  dumbbell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 6.5h11"></path><path d="M4 9.5v5M7.5 6v12M16.5 6v12M20 9.5v5M7.5 12h9"></path></svg>`,
  history: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l3.5 2"></path></svg>`,
  up: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><polyline points="18 15 12 9 6 15"></polyline></svg>`,
  down: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`,
  edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" width="18" height="18" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"></path></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>`
};

// ---------- App State ----------
const loaded = loadState();
const state = {
  tab: 'workout', // 'workout' | 'history' | 'plan'
  historyTab: 'sessions', // 'sessions' | 'progress'
  activeWorkoutId: 'A',
  planWorkoutId: 'A',
  progressExerciseId: '',
  expandedSessions: new Set(),
  openNotes: new Set(),
  warmupExpanded: false,
  plan: loaded.plan,
  history: loaded.history,
  drafts: loaded.drafts,
  settings: loaded.settings
};

// ---------- DOM Refs ----------
const elMain = document.getElementById('app-main');
const elHeaderProgress = document.getElementById('header-progress');
const elModalRoot = document.getElementById('modal-root');
const elToastRoot = document.getElementById('toast-root');
const elTimerBar = document.getElementById('timer-bar');
const elTimerFill = document.getElementById('timer-progress-fill');
const elTimerLabel = document.getElementById('timer-label');
const elTimerTime = document.getElementById('timer-time');
const elTimerPauseIcon = document.getElementById('icon-timer-pause');
const elTimerPlayIcon = document.getElementById('icon-timer-play');
const elImportInput = document.getElementById('import-file-input');

let toastTimer = null;
let elapsedInterval = null;

// ---------- Rest Timer ----------
const restTimer = new RestTimer(renderTimerBar, {
  soundEnabled: state.settings.soundEnabled
});

function renderTimerBar(tState) {
  if (!tState.active) {
    elTimerBar.classList.add('hidden');
    elMain.classList.remove('timer-open');
    return;
  }
  elTimerBar.classList.remove('hidden');
  elMain.classList.add('timer-open');
  elTimerBar.classList.toggle('finished', tState.finished);

  elTimerLabel.textContent = tState.finished
    ? `${tState.label || 'Przerwa'} — KONIEC!`
    : tState.label || 'Przerwa';
  elTimerTime.textContent = tState.finished
    ? '0:00'
    : formatSeconds(tState.remainingSeconds);

  const pct =
    tState.totalSeconds > 0
      ? Math.max(0, Math.min(100, (tState.remainingSeconds / tState.totalSeconds) * 100))
      : 0;
  elTimerFill.style.width = `${tState.finished ? 100 : pct}%`;

  elTimerPauseIcon.classList.toggle('hidden', tState.paused || tState.finished);
  elTimerPlayIcon.classList.toggle('hidden', !tState.paused || tState.finished);
}

// ---------- Helpers ----------
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg, isError = false) {
  if (toastTimer) clearTimeout(toastTimer);
  elToastRoot.textContent = msg;
  elToastRoot.classList.toggle('error', isError);
  elToastRoot.classList.remove('hidden');
  toastTimer = setTimeout(() => {
    elToastRoot.classList.add('hidden');
  }, 2600);
}

function applyTheme() {
  const theme = state.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f5f7' : '#111315');
  document.getElementById('icon-theme-sun').classList.toggle('hidden', theme === 'light');
  document.getElementById('icon-theme-moon').classList.toggle('hidden', theme !== 'light');
}

function syncModeToggleUI() {
  const btn = document.getElementById('btn-mode-toggle');
  const iconLog = document.getElementById('icon-mode-log');
  const iconSimple = document.getElementById('icon-mode-simple');
  if (!btn || !iconLog || !iconSimple) return;
  const isLog = state.settings.viewMode === 'log';
  iconLog.classList.toggle('hidden', isLog);
  iconSimple.classList.toggle('hidden', !isLog);
  btn.classList.toggle('active-mode', isLog);
  btn.title = isLog ? 'Przełącz na Ściągę' : 'Przełącz na Dziennik';
  btn.setAttribute('aria-label', btn.title);
}

function formatPolishSets(label) {
  const raw = String(label ?? '').trim();
  if (!raw) return '';
  const nums = raw.match(/\d+/g);
  const last = nums ? Number.parseInt(nums[nums.length - 1], 10) : NaN;
  if (raw === '1') return '1 seria';
  if ([2, 3, 4].includes(last) && (last < 10 || last > 20)) return `${raw} serie`;
  return `${raw} serii`;
}

function getWorkout(workoutId) {
  return state.plan.workouts.find((w) => w.id === workoutId) || state.plan.workouts[0];
}

function ensureDraft(workoutId) {
  const workout = getWorkout(workoutId);
  let draft = state.drafts[workoutId];
  if (!draft || typeof draft !== 'object') {
    draft = {
      startedAt: null,
      warmupDone: false,
      note: '',
      exercises: {}
    };
    state.drafts[workoutId] = draft;
  }
  if (!draft.exercises || typeof draft.exercises !== 'object') {
    draft.exercises = {};
  }
  for (const ex of workout.exercises) {
    if (!draft.exercises[ex.id]) {
      const count = Math.max(1, Number(ex.setsCount) || 1);
      draft.exercises[ex.id] = {
        showWeight: Boolean(ex.trackWeight),
        note: '',
        sets: Array.from({ length: count }, () => ({
          weight: '',
          reps: '',
          done: false
        }))
      };
    } else if (!Array.isArray(draft.exercises[ex.id].sets) || draft.exercises[ex.id].sets.length === 0) {
      const count = Math.max(1, Number(ex.setsCount) || 1);
      draft.exercises[ex.id].sets = Array.from({ length: count }, () => ({
        weight: '',
        reps: '',
        done: false
      }));
    }
  }
  return draft;
}

function draftHasProgress(workoutId) {
  const draft = state.drafts[workoutId];
  if (!draft) return false;
  if (draft.warmupDone || (draft.note && draft.note.trim() !== '')) return true;
  if (!draft.exercises) return false;
  return Object.values(draft.exercises).some((ex) =>
    (ex.sets || []).some((s) => s.done || s.weight !== '' || s.reps !== '') || (ex.note && ex.note.trim() !== '')
  );
}

function persistDraft(workoutId) {
  const draft = state.drafts[workoutId];
  if (draft) {
    saveDraft(workoutId, draft);
  }
}

function markDraftStarted(workoutId) {
  const draft = ensureDraft(workoutId);
  if (!draft.startedAt) {
    draft.startedAt = new Date().toISOString();
  }
}

function getWorkoutStats(workoutId) {
  const workout = getWorkout(workoutId);
  const draft = ensureDraft(workoutId);
  let totalSets = 0;
  let doneSets = 0;
  for (const ex of workout.exercises) {
    const exDraft = draft.exercises[ex.id];
    const sets = exDraft ? exDraft.sets : [];
    totalSets += sets.length;
    doneSets += sets.filter((s) => s.done).length;
  }
  return { totalSets, doneSets };
}

function updateLiveProgressUI() {
  if (state.tab !== 'workout' || state.settings.viewMode !== 'log') {
    elHeaderProgress.classList.add('hidden');
    return;
  }
  const workout = getWorkout(state.activeWorkoutId);
  if (!workout.exercises.length) {
    elHeaderProgress.classList.add('hidden');
    return;
  }
  const { totalSets, doneSets } = getWorkoutStats(workout.id);
  if (doneSets > 0) {
    elHeaderProgress.textContent = `${doneSets}/${totalSets}`;
    elHeaderProgress.classList.remove('hidden');
  } else {
    elHeaderProgress.classList.add('hidden');
  }

  const countEl = document.getElementById('finish-sets-count');
  if (countEl) {
    countEl.textContent = `${doneSets} / ${totalSets}`;
  }
  const elapsedEl = document.getElementById('finish-elapsed');
  const draft = state.drafts[workout.id];
  if (elapsedEl) {
    elapsedEl.textContent = draft?.startedAt ? formatElapsed(draft.startedAt) : '—';
  }
}

function formatElapsed(isoStart) {
  if (!isoStart) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoStart).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const PL_MONTHS_SHORT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];

function formatShortDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${PL_MONTHS_SHORT[d.getMonth()]}`;
}

function formatFullDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = d.getDate();
  const month = PL_MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}

function formatRelativeDate(iso) {
  if (!iso) return 'Nowy';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Nowy';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfToday - startOfDate) / 86400000);
  if (days === 0) return 'Dzisiaj';
  if (days === 1) return 'Wczoraj';
  if (days > 1 && days < 7) return `${days} dni temu`;
  return formatShortDate(iso);
}

function getDefaultRepNumber(repRange) {
  if (!repRange) return null;
  const match = String(repRange).match(/(\d+)/);
  return match ? Number.parseInt(match[1], 10) : null;
}

function formatLastSetSummary(sets, trackWeight) {
  return sets
    .map((s) => {
      const wStr = formatSetWeight(s);
      const hasR = s.reps !== '' && s.reps !== null && s.reps !== undefined;
      if (wStr && hasR) return `${wStr} × ${s.reps}`;
      if (wStr) return wStr;
      if (hasR) return trackWeight ? `${s.reps} powt.` : `${s.reps}`;
      return null;
    })
    .filter(Boolean)
    .join(' · ');
}

function generateId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// ---------- Rendering: Main Router ----------
function render() {
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.tab);
  });
  syncModeToggleUI();

  if (elapsedInterval) {
    clearInterval(elapsedInterval);
    elapsedInterval = null;
  }

  if (state.tab === 'workout') {
    renderWorkoutTab();
    elapsedInterval = setInterval(updateLiveProgressUI, 1000);
  } else if (state.tab === 'history') {
    renderHistoryTab();
  } else if (state.tab === 'plan') {
    renderPlanTab();
  }
  updateLiveProgressUI();
}

// ---------- Tab 1: Trening ----------
function groupWorkoutBySections(exercises) {
  const sections = [];
  for (const ex of exercises) {
    const secName = ex.section || 'Ćwiczenia';
    let sec = sections[sections.length - 1];
    if (!sec || sec.name !== secName || sec.rir !== (ex.sectionRir || '')) {
      sec = { name: secName, rir: ex.sectionRir || '', blocks: [] };
      sections.push(sec);
    }

    if (ex.groupId) {
      let block = sec.blocks[sec.blocks.length - 1];
      if (!block || block.type !== 'group' || block.groupId !== ex.groupId) {
        block = {
          type: 'group',
          groupId: ex.groupId,
          groupType: ex.groupType || 'superseria',
          items: []
        };
        sec.blocks.push(block);
      }
      block.items.push(ex);
    } else {
      sec.blocks.push({ type: 'single', item: ex });
    }
  }
  return sections;
}

function renderWorkoutTab() {
  const workout = getWorkout(state.activeWorkoutId);
  const draft = ensureDraft(workout.id);

  const switcherHtml = `
    <div class="workout-switcher" role="tablist" aria-label="Wybór treningu">
      ${state.plan.workouts
        .map((w) => {
          const isActive = w.id === workout.id;
          const lastDate = getLastWorkoutDate(state.history, w.id);
          const hasDraft = draftHasProgress(w.id);
          const meta = w.exercises.length === 0 ? 'Pusty' : formatRelativeDate(lastDate);
          return `
            <button
              type="button"
              role="tab"
              aria-selected="${isActive}"
              class="workout-pill ${isActive ? 'active' : ''}"
              data-action="select-workout"
              data-workout-id="${escapeHtml(w.id)}"
            >
              ${hasDraft ? '<span class="draft-dot" title="Niezapisany trening w toku"></span>' : ''}
              <span class="workout-pill-title">${escapeHtml(w.name)}</span>
              <span class="workout-pill-meta">${escapeHtml(meta)}</span>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  if (workout.exercises.length === 0) {
    elMain.innerHTML = `
      ${switcherHtml}
      <div class="empty-state">
        <div class="empty-icon">${ICONS.dumbbell}</div>
        <h2>${escapeHtml(workout.name)} jest gotowy do uzupełnienia</h2>
        <p>Nie masz jeszcze dodanych ćwiczeń w tym treningu. Przejdź do zakładki Plan, aby wpisać ćwiczenia, serie, zakresy powtórzeń i przerwy.</p>
        <button type="button" class="btn btn-primary" data-action="add-first-exercise" data-workout-id="${escapeHtml(workout.id)}">
          ${ICONS.plus}
          Dodaj pierwsze ćwiczenie
        </button>
      </div>
    `;
    return;
  }

  const isLogMode = state.settings.viewMode === 'log';
  if (!isLogMode) {
    elMain.innerHTML = `${switcherHtml}${renderSimpleWorkoutContent(workout)}`;
    return;
  }

  const warmupHtml = state.plan.warmupNote
    ? `
      <div class="warmup-card ${draft.warmupDone ? 'done' : ''} ${state.warmupExpanded ? 'expanded' : ''}" id="warmup-card">
        <div class="warmup-row">
          <button
            type="button"
            class="warmup-check"
            data-action="toggle-warmup-done"
            aria-label="Oznacz rozgrzewkę jako wykonaną"
          >${ICONS.check}</button>
          <button
            type="button"
            class="warmup-toggle"
            data-action="toggle-warmup-expand"
            aria-expanded="${state.warmupExpanded}"
          >
            <div style="min-width:0">
              <div class="warmup-title">Rozgrzewka ogólna (5–7 min)</div>
              ${!state.warmupExpanded ? `<div class="warmup-sub">${escapeHtml(state.plan.warmupNote)}</div>` : ''}
            </div>
            <span class="warmup-chevron">${ICONS.chevron}</span>
          </button>
        </div>
        ${state.warmupExpanded ? `<div class="warmup-body">${escapeHtml(state.plan.warmupNote)}</div>` : ''}
      </div>
    `
    : '';

  const sections = groupWorkoutBySections(workout.exercises);
  const sectionsHtml = sections
    .map(
      (sec) => `
      <section class="workout-section">
        <div class="section-header">
          <h2 class="section-title">${escapeHtml(sec.name)}</h2>
          ${sec.rir ? `<span class="section-rir">${escapeHtml(sec.rir)}</span>` : ''}
        </div>
        <div class="section-stack">
          ${sec.blocks
            .map((block) =>
              block.type === 'single'
                ? `<div class="exercise-card">${renderExerciseInner(block.item, draft, { inGroup: false })}</div>`
                : renderGroupBlock(block, draft)
            )
            .join('')}
        </div>
      </section>
    `
    )
    .join('');

  const { totalSets, doneSets } = getWorkoutStats(workout.id);
  const finishHtml = `
    <div class="finish-card">
      <div class="finish-stats">
        <div>
          <div class="finish-stat-label">Wykonane serie</div>
          <div class="finish-stat-value" id="finish-sets-count">${doneSets} / ${totalSets}</div>
        </div>
        <div style="text-align:right">
          <div class="finish-stat-label">Czas treningu</div>
          <div class="finish-stat-value" id="finish-elapsed">${draft.startedAt ? formatElapsed(draft.startedAt) : '—'}</div>
        </div>
      </div>
      <input
        type="text"
        class="session-note-input"
        id="session-note-input"
        placeholder="Notatka do całego treningu (opcjonalnie)…"
        value="${escapeHtml(draft.note || '')}"
      >
      <div class="finish-actions">
        <button type="button" class="btn btn-primary" data-action="finish-workout">
          ${ICONS.check}
          Zakończ i zapisz trening
        </button>
        ${
          draftHasProgress(workout.id)
            ? `<button type="button" class="btn btn-secondary btn-sm" data-action="reset-draft">Resetuj bieżący</button>`
            : ''
        }
      </div>
    </div>
  `;

  elMain.innerHTML = `${switcherHtml}${warmupHtml}${sectionsHtml}${finishHtml}`;
}

function formatQuickWeightSummary(lastLog, trackWeight) {
  if (!lastLog || !Array.isArray(lastLog.sets) || lastLog.sets.length === 0) return null;
  const nonEmpty = lastLog.sets.filter(
    (s) =>
      getSetNumericWeight(s) !== null ||
      (s.reps !== '' && s.reps !== null && s.reps !== undefined)
  );
  if (nonEmpty.length === 0) return null;

  const weightKeys = nonEmpty
    .map((s) => {
      const w = getSetNumericWeight(s);
      if (w === null) return null;
      return `${Number(s.multiplier) || 1}|${Number(s.barWeight) || 0}|${w}`;
    })
    .filter(Boolean);
  const uniqueKeys = Array.from(new Set(weightKeys));
  const reps = nonEmpty.map((s) => String(s.reps ?? '').trim()).filter(Boolean);

  if (uniqueKeys.length === 1) {
    const sample = nonEmpty.find((s) => getSetNumericWeight(s) !== null);
    const w = getSetNumericWeight(sample);
    const mult = Number(sample.multiplier) || 1;
    return {
      primary: mult > 1 ? `${mult}×${formatWeight(w)} kg` : `${formatWeight(w)} kg`,
      secondary: reps.length > 0 ? reps.join(', ') : ''
    };
  }
  if (uniqueKeys.length > 1) {
    return {
      primary: nonEmpty
        .map((s) => {
          const w = getSetNumericWeight(s);
          const mult = Number(s.multiplier) || 1;
          const wStr = w !== null ? (mult > 1 ? `${mult}×${formatWeight(w)}` : formatWeight(w)) : '';
          const r = String(s.reps ?? '').trim();
          if (wStr && r) return `${wStr}×${r}`;
          return wStr ? `${wStr} kg` : r;
        })
        .filter(Boolean)
        .join(' · '),
      secondary: ''
    };
  }
  return {
    primary: reps.length > 0 ? (trackWeight ? `${reps.join(', ')} powt.` : reps.join(', ')) : '—',
    secondary: ''
  };
}

function renderSimpleWorkoutContent(workout) {
  const warmupHtml = state.plan.warmupNote
    ? `
      <div class="simple-warmup-wrap ${state.warmupExpanded ? 'expanded' : ''}">
        <button
          type="button"
          class="simple-warmup-btn"
          data-action="toggle-warmup-expand"
          aria-expanded="${state.warmupExpanded}"
        >
          <span class="simple-warmup-label">Rozgrzewka · 5–7 min</span>
          <span class="warmup-chevron">${ICONS.chevron}</span>
        </button>
        ${state.warmupExpanded ? `<div class="simple-warmup-body">${escapeHtml(state.plan.warmupNote)}</div>` : ''}
      </div>
    `
    : '';

  const sections = groupWorkoutBySections(workout.exercises);
  const sectionsHtml = sections
    .map(
      (sec) => `
      <section class="workout-section simple-section">
        <div class="section-header">
          <h2 class="section-title">${escapeHtml(sec.name)}</h2>
          ${sec.rir ? `<span class="simple-section-rir">${escapeHtml(sec.rir)}</span>` : ''}
        </div>
        <div class="section-stack">
          ${sec.blocks
            .map((block) =>
              block.type === 'single'
                ? `<div class="simple-ex-card">${renderSimpleExerciseInner(block.item, { inGroup: false })}</div>`
                : renderSimpleGroupBlock(block)
            )
            .join('')}
        </div>
      </section>
    `
    )
    .join('');

  return `${warmupHtml}${sectionsHtml}`;
}

function renderSimpleGroupBlock(block) {
  const first = block.items[0];
  const last = block.items[block.items.length - 1];
  const typeLabel =
    block.groupType === 'obwod'
      ? 'Obwód'
      : block.items.length > 2
      ? 'Gigaset'
      : 'Superseria';
  const codes = block.items.map((i) => i.code).filter(Boolean).join(' + ');
  const setsText = formatPolishSets(first.setsLabel || String(first.setsCount || ''));
  const groupRestText = first.groupRestAfter || last.restText || '';
  const groupRestSeconds = first.groupRestSeconds || last.restSeconds || 0;

  const itemsHtml = block.items
    .map((ex, idx) => {
      const isLast = idx === block.items.length - 1;
      const showConnectorRest = !isLast && ex.restText && ex.restSeconds > 0;
      return `
        <div class="group-item simple-group-item">
          ${renderSimpleExerciseInner(ex, { inGroup: true, isLastInGroup: isLast })}
        </div>
        ${
          showConnectorRest
            ? `
          <div class="group-connector-rest">
            <button
              type="button"
              class="simple-rest-btn"
              data-action="start-timer"
              data-seconds="${ex.restSeconds}"
              data-label="${escapeHtml(ex.restText)}"
            >${ICONS.clock} ${escapeHtml(ex.restText)}</button>
          </div>
        `
            : ''
        }
      `;
    })
    .join('');

  return `
    <div class="group-card simple-group-card">
      <div class="group-header simple-group-header">
        <span class="group-label">${escapeHtml(typeLabel)}${codes ? ` · ${escapeHtml(codes)}` : ''}</span>
        ${setsText ? `<span class="simple-group-sets">${escapeHtml(setsText)}</span>` : ''}
      </div>
      <div class="group-items">${itemsHtml}</div>
      ${
        groupRestText
          ? `
        <div class="group-footer-rest simple-group-footer">
          <span class="group-footer-text">Po serii:</span>
          ${
            groupRestSeconds > 0
              ? `<button
                  type="button"
                  class="simple-rest-btn"
                  data-action="start-timer"
                  data-seconds="${groupRestSeconds}"
                  data-label="${escapeHtml(`${typeLabel} ${codes}`)}"
                >${ICONS.clock} ${escapeHtml(groupRestText)}</button>`
              : `<span class="group-footer-text">${escapeHtml(groupRestText)}</span>`
          }
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderSimpleExerciseInner(ex, { inGroup = false, isLastInGroup = false } = {}) {
  const lastLog = getLastExerciseLog(state.history, ex.id);
  const summary = formatQuickWeightSummary(lastLog, ex.trackWeight);
  const targetStr = inGroup
    ? ex.repRange || ''
    : ex.setsLabel
    ? ex.repRange
      ? `${ex.setsLabel} × ${ex.repRange}`
      : formatPolishSets(ex.setsLabel)
    : ex.repRange || '';
  const showHeaderRest = !inGroup && ex.restText && ex.restSeconds > 0;

  const weightControlHtml = summary
    ? `
      <button
        type="button"
        class="simple-weight-btn"
        data-action="open-quick-weight"
        data-exercise-id="${escapeHtml(ex.id)}"
        title="Zmień ostatni ciężar / wynik"
      >
        <span class="simple-weight-main">${escapeHtml(summary.primary)}</span>
        ${summary.secondary ? `<span class="simple-weight-sub">${escapeHtml(summary.secondary)}</span>` : ''}
      </button>
    `
    : ex.trackWeight
    ? `
      <button
        type="button"
        class="simple-weight-btn empty"
        data-action="open-quick-weight"
        data-exercise-id="${escapeHtml(ex.id)}"
      >+ kg</button>
    `
    : '';

  const restHtml = showHeaderRest
    ? `<button
        type="button"
        class="simple-rest-btn"
        data-action="start-timer"
        data-seconds="${ex.restSeconds}"
        data-label="${escapeHtml(ex.name)}"
      >${ICONS.clock} ${escapeHtml(ex.restText)}</button>`
    : !inGroup && ex.restText
    ? `<span class="simple-rest-static">${ICONS.clock} ${escapeHtml(ex.restText)}</span>`
    : inGroup && !isLastInGroup && ex.restText && !ex.restSeconds
    ? `<span class="simple-rest-static">${escapeHtml(ex.restText)}</span>`
    : '';

  const metaParts = [];
  if (targetStr) metaParts.push(`<span class="simple-target">${escapeHtml(targetStr)}</span>`);
  if (restHtml) metaParts.push(restHtml);

  return `
    <div class="simple-ex-row">
      <div class="ex-title-wrap">
        ${ex.code ? `<span class="ex-code simple-ex-code">${escapeHtml(ex.code)}</span>` : ''}
        <div class="ex-name-block">
          <div class="simple-ex-top">
            <h3 class="ex-name">
              <button
                type="button"
                class="simple-name-btn"
                data-action="open-exercise-detail"
                data-exercise-id="${escapeHtml(ex.id)}"
              >${escapeHtml(ex.name)}</button>
            </h3>
            <div class="simple-ex-right">
              ${weightControlHtml}
              <button
                type="button"
                class="simple-detail-btn"
                data-action="open-exercise-detail"
                data-exercise-id="${escapeHtml(ex.id)}"
                aria-label="Szczegóły: ${escapeHtml(ex.name)}"
                title="Szczegóły ćwiczenia"
              >${ICONS.chevronRight}</button>
            </div>
          </div>
          ${metaParts.length > 0 ? `<div class="simple-metrics-row">${metaParts.join('')}</div>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderGroupBlock(block, draft) {
  const first = block.items[0];
  const last = block.items[block.items.length - 1];
  const typeLabel =
    block.groupType === 'obwod'
      ? 'Obwód'
      : block.items.length > 2
      ? 'Gigaset'
      : 'Superseria';
  const codes = block.items.map((i) => i.code).filter(Boolean).join(' + ');
  const setsLabel = first.setsLabel || String(first.setsCount || '');
  const groupRestText = first.groupRestAfter || last.restText || '';
  const groupRestSeconds = first.groupRestSeconds || last.restSeconds || 0;

  const itemsHtml = block.items
    .map((ex, idx) => {
      const isLast = idx === block.items.length - 1;
      const showConnectorRest = !isLast && ex.restText && ex.restSeconds > 0;
      return `
        <div class="group-item">
          ${renderExerciseInner(ex, draft, { inGroup: true, isLastInGroup: isLast })}
        </div>
        ${
          showConnectorRest
            ? `
          <div class="group-connector-rest">
            <button
              type="button"
              class="rest-pill"
              data-action="start-timer"
              data-seconds="${ex.restSeconds}"
              data-label="${escapeHtml(ex.restText)}"
            >${ICONS.clock} ${escapeHtml(ex.restText)}</button>
          </div>
        `
            : ''
        }
      `;
    })
    .join('');

  return `
    <div class="group-card">
      <div class="group-header">
        <span class="group-label">${escapeHtml(typeLabel)}${codes ? ` · ${escapeHtml(codes)}` : ''}</span>
        ${setsLabel ? `<span class="group-sets-tag">${escapeHtml(setsLabel)} serii</span>` : ''}
      </div>
      <div class="group-items">${itemsHtml}</div>
      ${
        groupRestText
          ? `
        <div class="group-footer-rest">
          <span class="group-footer-text">Po serii:</span>
          ${
            groupRestSeconds > 0
              ? `<button
                  type="button"
                  class="rest-pill"
                  data-action="start-timer"
                  data-seconds="${groupRestSeconds}"
                  data-label="${escapeHtml(`${typeLabel} ${codes}`)}"
                >${ICONS.clock} ${escapeHtml(groupRestText)}</button>`
              : `<span class="group-footer-text">${escapeHtml(groupRestText)}</span>`
          }
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderExerciseInner(ex, draft, { inGroup = false, isLastInGroup = false } = {}) {
  const exDraft = draft.exercises[ex.id];
  const lastLog = getLastExerciseLog(state.history, ex.id);
  const showWeight = Boolean(exDraft.showWeight);
  const targetStr = ex.setsLabel
    ? ex.repRange
      ? `${ex.setsLabel} × ${ex.repRange}`
      : `${ex.setsLabel} serie`
    : ex.repRange || '';

  const noteOpen = state.openNotes.has(ex.id) || (exDraft.note && exDraft.note.trim() !== '');
  const showHeaderRest = !inGroup && ex.restText && ex.restSeconds > 0;
  const lastSummary = lastLog ? formatLastSetSummary(lastLog.sets, showWeight || ex.trackWeight) : '';

  const safeVideo =
    ex.videoUrl && /^https?:\/\//i.test(ex.videoUrl.trim()) ? ex.videoUrl.trim() : '';

  return `
    <div class="ex-block" data-exercise-id="${escapeHtml(ex.id)}">
      <div class="ex-head">
        <div class="ex-title-wrap">
          ${ex.code ? `<span class="ex-code">${escapeHtml(ex.code)}</span>` : ''}
          <div class="ex-name-block">
            <h3 class="ex-name">${escapeHtml(ex.name)}${
              safeVideo
                ? `<a class="ex-video-link" href="${escapeHtml(safeVideo)}" target="_blank" rel="noopener noreferrer" title="Filmik z techniką">${ICONS.video}</a>`
                : ''
            }</h3>
            <div class="ex-meta-row">
              ${targetStr ? `<span class="target-badge">${escapeHtml(targetStr)}</span>` : ''}
              ${
                showHeaderRest
                  ? `<button
                      type="button"
                      class="rest-pill"
                      data-action="start-timer"
                      data-seconds="${ex.restSeconds}"
                      data-label="${escapeHtml(ex.name)}"
                    >${ICONS.clock} ${escapeHtml(ex.restText)}</button>`
                  : !inGroup && ex.restText
                  ? `<span class="rest-pill muted">${ICONS.clock} ${escapeHtml(ex.restText)}</span>`
                  : ''
              }
              ${
                inGroup && !isLastInGroup && ex.restText && !ex.restSeconds
                  ? `<span class="target-badge">${escapeHtml(ex.restText)}</span>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>

      ${ex.notes ? `<p class="ex-cue">${escapeHtml(ex.notes)}</p>` : ''}

      ${
        lastLog && lastSummary
          ? `
        <div class="last-strip">
          <div class="last-strip-text">
            <span class="last-strip-date">Ostatnio (${escapeHtml(formatShortDate(lastLog.date))}):</span>
            <span class="last-strip-sets">${escapeHtml(lastSummary)}</span>
          </div>
          <button
            type="button"
            class="copy-last-btn"
            data-action="copy-last"
            data-exercise-id="${escapeHtml(ex.id)}"
          >Przepisz</button>
        </div>
      `
          : ''
      }

      <div class="sets-list">
        <div class="sets-cols-head ${showWeight ? '' : 'no-weight'}">
          <span>S</span>
          ${
            showWeight
              ? `<span>${
                  getExerciseWeightMeta(ex).multiplier > 1
                    ? 'Na stronę (kg)'
                    : 'Ciężar (kg)'
                }</span>`
              : ''
          }
          <span>${ex.repRange && ex.repRange.toLowerCase().includes('s') ? 'Czas / powt.' : 'Powt.'}</span>
          <span>OK</span>
        </div>
        ${exDraft.sets
          .map((set, idx) => {
            const lastSet = lastLog?.sets?.[idx] || null;
            const lastNumW = getSetNumericWeight(lastSet);
            const wPlaceholder = lastNumW !== null ? formatWeight(lastNumW) : 'kg';
            const rPlaceholder =
              lastSet && lastSet.reps !== '' && lastSet.reps !== undefined
                ? String(lastSet.reps)
                : ex.repRange || '—';
            return `
              <div class="set-row ${showWeight ? '' : 'no-weight'} ${set.done ? 'done' : ''}" data-set-row="${escapeHtml(ex.id)}-${idx}">
                <span class="set-num">${idx + 1}</span>
                ${
                  showWeight
                    ? `
                  <div class="stepper">
                    <button
                      type="button"
                      class="step-btn"
                      data-action="step-weight"
                      data-exercise-id="${escapeHtml(ex.id)}"
                      data-set-index="${idx}"
                      data-delta="-1"
                      aria-label="Zmniejsz ciężar"
                    >−</button>
                    <input
                      type="text"
                      inputmode="decimal"
                      class="step-input"
                      data-field="weight"
                      data-exercise-id="${escapeHtml(ex.id)}"
                      data-set-index="${idx}"
                      value="${escapeHtml(set.weight)}"
                      placeholder="${escapeHtml(wPlaceholder)}"
                      aria-label="Ciężar seria ${idx + 1}"
                    >
                    <button
                      type="button"
                      class="step-btn"
                      data-action="step-weight"
                      data-exercise-id="${escapeHtml(ex.id)}"
                      data-set-index="${idx}"
                      data-delta="1"
                      aria-label="Zwiększ ciężar"
                    >+</button>
                  </div>
                `
                    : ''
                }
                <div class="stepper">
                  <button
                    type="button"
                    class="step-btn"
                    data-action="step-reps"
                    data-exercise-id="${escapeHtml(ex.id)}"
                    data-set-index="${idx}"
                    data-delta="-1"
                    aria-label="Zmniejsz powtórzenia"
                  >−</button>
                  <input
                    type="text"
                    inputmode="text"
                    class="step-input"
                    data-field="reps"
                    data-exercise-id="${escapeHtml(ex.id)}"
                    data-set-index="${idx}"
                    value="${escapeHtml(set.reps)}"
                    placeholder="${escapeHtml(rPlaceholder)}"
                    aria-label="Powtórzenia seria ${idx + 1}"
                  >
                  <button
                    type="button"
                    class="step-btn"
                    data-action="step-reps"
                    data-exercise-id="${escapeHtml(ex.id)}"
                    data-set-index="${idx}"
                    data-delta="1"
                    aria-label="Zwiększ powtórzenia"
                  >+</button>
                </div>
                <button
                  type="button"
                  class="done-btn"
                  data-action="toggle-set-done"
                  data-exercise-id="${escapeHtml(ex.id)}"
                  data-set-index="${idx}"
                  aria-label="Oznacz serię ${idx + 1} jako wykonaną"
                  aria-pressed="${set.done}"
                >${ICONS.check}</button>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="ex-footer">
        <div class="ex-footer-left">
          <button type="button" class="chip-btn" data-action="add-set" data-exercise-id="${escapeHtml(ex.id)}">+ Seria</button>
          ${
            exDraft.sets.length > 1
              ? `<button type="button" class="chip-btn" data-action="remove-set" data-exercise-id="${escapeHtml(ex.id)}">− Seria</button>`
              : ''
          }
        </div>
        <div class="ex-footer-right">
          ${
            !ex.trackWeight
              ? `<button type="button" class="chip-btn ${showWeight ? 'active' : ''}" data-action="toggle-weight-col" data-exercise-id="${escapeHtml(ex.id)}">${showWeight ? 'Ukryj kg' : '+ ciężar'}</button>`
              : ''
          }
          <button type="button" class="chip-btn ${noteOpen ? 'active' : ''}" data-action="toggle-ex-note" data-exercise-id="${escapeHtml(ex.id)}">Notatka</button>
        </div>
      </div>

      ${
        noteOpen
          ? `<input
              type="text"
              class="ex-note-input"
              data-field="ex-note"
              data-exercise-id="${escapeHtml(ex.id)}"
              value="${escapeHtml(exDraft.note || '')}"
              placeholder="Twoja notatka do tego ćwiczenia…"
            >`
          : ''
      }
    </div>
  `;
}

// ---------- Tab 2: Historia ----------
function renderHistoryTab() {
  const subTabsHtml = `
    <div class="sub-tabs" role="tablist">
      <button type="button" class="sub-tab ${state.historyTab === 'sessions' ? 'active' : ''}" data-action="set-history-tab" data-sub="sessions">Treningi (${state.history.length})</button>
      <button type="button" class="sub-tab ${state.historyTab === 'progress' ? 'active' : ''}" data-action="set-history-tab" data-sub="progress">Postęp</button>
    </div>
  `;

  if (state.historyTab === 'progress') {
    elMain.innerHTML = `${subTabsHtml}${renderProgressView()}`;
    return;
  }

  if (state.history.length === 0) {
    elMain.innerHTML = `
      ${subTabsHtml}
      <div class="empty-state">
        <div class="empty-icon">${ICONS.history}</div>
        <h2>Brak zapisanych treningów</h2>
        <p>Gdy skończysz pierwszy trening i klikniesz „Zakończ i zapisz trening”, pojawi się tutaj Twoja historia i ściąga z ciężarów.</p>
      </div>
    `;
    return;
  }

  const cardsHtml = state.history
    .map((session) => {
      const expanded = state.expandedSessions.has(session.id);
      const exCount = (session.exercises || []).length;
      const doneSets = (session.exercises || []).reduce(
        (acc, e) => acc + (e.sets || []).filter((s) => s.done).length,
        0
      );
      const totalSets = (session.exercises || []).reduce(
        (acc, e) => acc + (e.sets || []).length,
        0
      );
      const durText = session.durationMinutes ? ` · ${session.durationMinutes} min` : '';

      return `
        <article class="history-card">
          <button
            type="button"
            class="history-head"
            data-action="toggle-session"
            data-session-id="${escapeHtml(session.id)}"
            aria-expanded="${expanded}"
          >
            <div style="min-width:0">
              <div class="history-head-title">
                <span class="history-badge">${escapeHtml(session.workoutId)}</span>
                <span>${escapeHtml(session.workoutName)}</span>
              </div>
              <div class="history-head-meta">${escapeHtml(formatFullDate(session.date))} · ${doneSets || totalSets} serii · ${exCount} ćw.${escapeHtml(durText)}</div>
            </div>
            <span class="warmup-chevron" style="${expanded ? 'transform:rotate(180deg)' : ''}">${ICONS.chevron}</span>
          </button>
          ${
            expanded
              ? `
            <div class="history-body">
              ${session.note ? `<div class="history-session-note">${escapeHtml(session.note)}</div>` : ''}
              ${(session.exercises || [])
                .map(
                  (e) => `
                <div class="history-ex-row">
                  <div class="history-ex-name">${e.code ? `${escapeHtml(e.code)} · ` : ''}${escapeHtml(e.name)}</div>
                  <div class="history-sets-wrap">
                    ${(e.sets || [])
                      .map((s) => {
                        const wStr = formatSetWeight(s, { includeTotal: true });
                        const label =
                          wStr && s.reps
                            ? `${wStr} × ${s.reps}`
                            : wStr
                            ? wStr
                            : s.reps
                            ? `${s.reps}`
                            : '✓';
                        return `<span class="set-pill">${escapeHtml(label)}</span>`;
                      })
                      .join('')}
                  </div>
                  ${e.note ? `<div class="history-ex-note">${escapeHtml(e.note)}</div>` : ''}
                </div>
              `
                )
                .join('')}
              <div class="history-actions">
                <button type="button" class="btn btn-danger btn-sm" data-action="delete-session" data-session-id="${escapeHtml(session.id)}">
                  ${ICONS.trash} Usuń wpis
                </button>
              </div>
            </div>
          `
              : ''
          }
        </article>
      `;
    })
    .join('');

  elMain.innerHTML = `${subTabsHtml}<div class="history-list">${cardsHtml}</div>`;
}

function renderProgressView() {
  const allExercises = [];
  for (const w of state.plan.workouts) {
    for (const ex of w.exercises) {
      allExercises.push({ ...ex, workoutName: w.name });
    }
  }
  if (allExercises.length === 0) {
    return `<div class="empty-state"><p>Brak ćwiczeń w planie.</p></div>`;
  }

  if (!state.progressExerciseId || !allExercises.some((e) => e.id === state.progressExerciseId)) {
    const withData = allExercises.find((e) => getExerciseHistory(state.history, e.id).length > 0);
    state.progressExerciseId = withData ? withData.id : allExercises[0].id;
  }

  const entries = getExerciseHistory(state.history, state.progressExerciseId);
  let bestWeight = null;
  let bestVolume = null;
  let bestVolumeLabel = '';

  for (const entry of entries) {
    for (const s of entry.sets) {
      const w = getSetTotalWeight(s);
      const r = parseNumber(s.reps);
      if (w !== null && (bestWeight === null || w > bestWeight)) {
        bestWeight = w;
      }
      if (w !== null && r !== null) {
        const vol = w * r;
        if (bestVolume === null || vol > bestVolume) {
          bestVolume = vol;
          bestVolumeLabel = `${formatWeight(w)}×${formatWeight(r)}`;
        }
      }
    }
  }

  return `
    <div class="progress-controls">
      <label class="field-label" for="progress-ex-select">Wybierz ćwiczenie</label>
      <select id="progress-ex-select" class="field-select">
        ${allExercises
          .map(
            (e) =>
              `<option value="${escapeHtml(e.id)}" ${e.id === state.progressExerciseId ? 'selected' : ''}>${escapeHtml(e.workoutName)} · ${e.code ? `${escapeHtml(e.code)} ` : ''}${escapeHtml(e.name)}</option>`
          )
          .join('')}
      </select>
    </div>

    ${
      entries.length === 0
        ? `<div class="empty-state"><p>Nie zapisano jeszcze żadnej serii dla tego ćwiczenia.</p></div>`
        : `
      <div class="best-strip">
        <div class="stat-tile">
          <div class="stat-tile-label">Największy ciężar</div>
          <div class="stat-tile-value">${bestWeight !== null ? `${escapeHtml(formatWeight(bestWeight))} kg` : '—'}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-label">Najlepsza seria</div>
          <div class="stat-tile-value">${bestVolumeLabel ? escapeHtml(bestVolumeLabel) : '—'}</div>
        </div>
      </div>
      <div class="history-list">
        ${entries
          .map(
            (entry) => `
          <div class="history-card" style="padding:12px 14px">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px">
              <strong style="font-size:13.5px">${escapeHtml(formatFullDate(entry.date))}</strong>
              <span class="history-badge">${escapeHtml(entry.workoutId)}</span>
            </div>
            <div class="history-sets-wrap">
              ${entry.sets
                .map((s) => {
                  const wStr = formatSetWeight(s, { includeTotal: true });
                  const lbl =
                    wStr && s.reps
                      ? `${wStr} × ${s.reps}`
                      : wStr
                      ? wStr
                      : `${s.reps}`;
                  return `<span class="set-pill">${escapeHtml(lbl)}</span>`;
                })
                .join('')}
            </div>
            ${entry.note ? `<div class="history-ex-note">${escapeHtml(entry.note)}</div>` : ''}
          </div>
        `
          )
          .join('')}
      </div>
    `
    }
  `;
}

// ---------- Tab 3: Plan & Ustawienia ----------
function renderPlanTab() {
  const workout = getWorkout(state.planWorkoutId);

  const switcherHtml = `
    <div class="workout-switcher">
      ${state.plan.workouts
        .map(
          (w) => `
        <button
          type="button"
          class="workout-pill ${w.id === workout.id ? 'active' : ''}"
          data-action="select-plan-workout"
          data-workout-id="${escapeHtml(w.id)}"
        >
          <span class="workout-pill-title">${escapeHtml(w.name)}</span>
          <span class="workout-pill-meta">${w.exercises.length} ćw.</span>
        </button>
      `
        )
        .join('')}
    </div>
  `;

  const listHtml =
    workout.exercises.length === 0
      ? `
      <div class="empty-state">
        <p>${escapeHtml(workout.name)} nie ma jeszcze żadnych ćwiczeń.</p>
        <button type="button" class="btn btn-primary" data-action="open-add-exercise" data-workout-id="${escapeHtml(workout.id)}">
          ${ICONS.plus} Dodaj ćwiczenie
        </button>
      </div>
    `
      : `
      <div class="plan-list">
        ${workout.exercises
          .map(
            (ex, idx) => `
          <div class="plan-item">
            <div class="plan-item-top">
              <div class="ex-title-wrap">
                ${ex.code ? `<span class="ex-code">${escapeHtml(ex.code)}</span>` : ''}
                <div style="min-width:0">
                  <div class="ex-name" style="font-size:14.5px">${escapeHtml(ex.name)}</div>
                  <div class="plan-item-meta">
                    <span>${escapeHtml(ex.section || '')}</span>
                    <span>· ${escapeHtml(ex.setsLabel || String(ex.setsCount))} × ${escapeHtml(ex.repRange || '—')}</span>
                    ${ex.groupId ? `<span class="plan-group-tag">${escapeHtml(ex.groupType === 'obwod' ? 'Obwód' : 'Superseria')} ${escapeHtml(ex.groupId)}</span>` : ''}
                  </div>
                </div>
              </div>
            </div>
            <div class="plan-item-actions">
              <div class="plan-move-btns">
                <button type="button" class="chip-btn" data-action="move-exercise" data-workout-id="${escapeHtml(workout.id)}" data-index="${idx}" data-dir="-1" ${idx === 0 ? 'disabled style="opacity:0.35"' : ''} aria-label="Przesuń wyżej">${ICONS.up}</button>
                <button type="button" class="chip-btn" data-action="move-exercise" data-workout-id="${escapeHtml(workout.id)}" data-index="${idx}" data-dir="1" ${idx === workout.exercises.length - 1 ? 'disabled style="opacity:0.35"' : ''} aria-label="Przesuń niżej">${ICONS.down}</button>
              </div>
              <div class="plan-edit-btns">
                <button type="button" class="chip-btn" data-action="open-edit-exercise" data-workout-id="${escapeHtml(workout.id)}" data-exercise-id="${escapeHtml(ex.id)}">${ICONS.edit} Edytuj</button>
                <button type="button" class="chip-btn" style="color:var(--danger)" data-action="delete-exercise" data-workout-id="${escapeHtml(workout.id)}" data-exercise-id="${escapeHtml(ex.id)}" aria-label="Usuń ćwiczenie">${ICONS.trash}</button>
              </div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;

  const settingsHtml = `
    <div class="settings-card">
      <h2>Ustawienia i kopia zapasowa</h2>

      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">Domyślny widok</div>
          <div class="setting-desc">Ściąga (prosta) lub pełny Dziennik</div>
        </div>
        <div class="seg-control">
          <button type="button" class="seg-btn ${state.settings.viewMode !== 'log' ? 'active' : ''}" data-action="set-view-mode" data-mode="simple">Ściąga</button>
          <button type="button" class="seg-btn ${state.settings.viewMode === 'log' ? 'active' : ''}" data-action="set-view-mode" data-mode="log">Dziennik</button>
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">Motyw</div>
          <div class="setting-desc">Ciemny idealny na siłownię</div>
        </div>
        <div class="seg-control">
          <button type="button" class="seg-btn ${state.settings.theme === 'dark' ? 'active' : ''}" data-action="set-theme" data-theme="dark">Ciemny</button>
          <button type="button" class="seg-btn ${state.settings.theme === 'light' ? 'active' : ''}" data-action="set-theme" data-theme="light">Jasny</button>
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">Skok ciężaru (kg)</div>
          <div class="setting-desc">Dla przycisków − i + przy seriach</div>
        </div>
        <div class="seg-control">
          ${[1.25, 2.5, 5]
            .map(
              (step) =>
                `<button type="button" class="seg-btn ${Number(state.settings.weightStep) === step ? 'active' : ''}" data-action="set-weight-step" data-step="${step}">${String(step).replace('.', ',')}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">Auto-start minutnika</div>
          <div class="setting-desc">Po odhaczeniu serii (✓)</div>
        </div>
        <button type="button" class="toggle-switch ${state.settings.autoStartTimer ? 'on' : ''}" data-action="toggle-setting" data-key="autoStartTimer" aria-pressed="${state.settings.autoStartTimer}" aria-label="Auto-start minutnika"></button>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">Dźwięk i wibracje</div>
          <div class="setting-desc">Sygnał na koniec przerwy</div>
        </div>
        <button type="button" class="toggle-switch ${state.settings.soundEnabled ? 'on' : ''}" data-action="toggle-setting" data-key="soundEnabled" aria-pressed="${state.settings.soundEnabled}" aria-label="Dźwięk i wibracje"></button>
      </div>

      <div class="backup-grid">
        <button type="button" class="btn btn-secondary btn-sm" data-action="export-backup">Eksportuj JSON</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="import-backup">Importuj JSON</button>
      </div>

      <div class="backup-grid">
        <button type="button" class="btn btn-secondary btn-sm" data-action="reset-default-plan">Przywróć przykładowy</button>
        <button type="button" class="btn btn-danger btn-sm" data-action="clear-plan-empty">Wyczyść plan</button>
      </div>
      <p class="helper-text" style="margin-top:-6px">Import JSON akceptuje zarówno pełną kopię (plan + historia), jak i sam plan (wtedy historia zostaje). Czyszczenie planu nie usuwa historii treningów.</p>
    </div>
  `;

  elMain.innerHTML = `
    ${switcherHtml}
    <div class="plan-toolbar">
      <strong style="font-size:15px">${escapeHtml(workout.name)}</strong>
      <button type="button" class="btn btn-primary btn-sm" data-action="open-add-exercise" data-workout-id="${escapeHtml(workout.id)}">
        ${ICONS.plus} Dodaj ćwiczenie
      </button>
    </div>
    ${listHtml}
    ${settingsHtml}
  `;
}

// ---------- Modals ----------
function openModal(html) {
  elModalRoot.innerHTML = html;
  elModalRoot.classList.remove('hidden');
}

function closeModal() {
  elModalRoot.classList.add('hidden');
  elModalRoot.innerHTML = '';
}

function getQuickWeightLabel(weightMode, barWeight) {
  if (weightMode === 'barbell') {
    return `Talerze na stronę (kg) · gryf ${formatWeight(barWeight)} kg`;
  }
  if (weightMode === 'pair') {
    return 'Ciężar na stronę / hantlę (kg)';
  }
  return 'Ciężar (kg)';
}

function formatTotalPreviewText(rawVal, weightMode, barWeight) {
  if (weightMode !== 'pair' && weightMode !== 'barbell') return '';
  const w = parseNumber(rawVal);
  if (w === null) return '';
  const multiplier = 2;
  const bar = weightMode === 'barbell' ? Math.max(0, round2(barWeight || 0)) : 0;
  const total = computeTotalWeight(w, multiplier, bar);
  if (total === null) return '';
  if (bar > 0) {
    return `Łącznie: ${formatWeight(total)} kg (gryf ${formatWeight(bar)} + 2 × ${formatWeight(w)} kg)`;
  }
  return `Łącznie: ${formatWeight(total)} kg (2 × ${formatWeight(w)} kg)`;
}

function syncQuickWeightModalUI() {
  const modeInput = document.getElementById('qw-mode');
  const barRow = document.getElementById('qw-bar-row');
  const barInput = document.getElementById('qw-barweight');
  const weightLabel = document.getElementById('qw-weight-label');
  const weightInput = document.getElementById('qw-weight');
  const preview = document.getElementById('qw-total-preview');
  if (!modeInput || !weightInput) return;

  const mode = ['total', 'pair', 'barbell'].includes(modeInput.value) ? modeInput.value : 'total';
  const barWeight = mode === 'barbell' ? Math.max(0, parseNumber(barInput?.value) ?? 0) : 0;

  document.querySelectorAll('[data-action="qw-set-mode"]').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (barRow) barRow.classList.toggle('hidden', mode !== 'barbell');

  if (barInput) {
    const currentBar = parseNumber(barInput.value);
    document.querySelectorAll('[data-action="qw-set-bar"]').forEach((btn) => {
      const preset = Number(btn.dataset.bar);
      btn.classList.toggle('active', currentBar !== null && Math.abs(currentBar - preset) < 0.001);
    });
  }

  if (weightLabel) {
    weightLabel.textContent = getQuickWeightLabel(mode, barWeight);
  }

  if (preview) {
    const text = formatTotalPreviewText(weightInput.value, mode, barWeight);
    if (text) {
      preview.textContent = text;
      preview.classList.remove('hidden');
    } else {
      preview.textContent = '';
      preview.classList.add('hidden');
    }
  }
}

function openExerciseDetailModal(workoutId, exerciseId) {
  const workout = getWorkout(workoutId);
  const ex = workout.exercises.find((e) => e.id === exerciseId);
  if (!ex) return;

  const { weightMode, barWeight } = getExerciseWeightMeta(ex);
  const lastLog = getLastExerciseLog(state.history, ex.id);
  const entries = getExerciseHistory(state.history, ex.id);
  const recentEntries = entries.slice(0, 5);

  let bestWeight = null;
  for (const entry of entries) {
    for (const s of entry.sets) {
      const tw = getSetTotalWeight(s);
      if (tw !== null && (bestWeight === null || tw > bestWeight)) {
        bestWeight = tw;
      }
    }
  }

  const subtitleParts = [];
  if (ex.section) subtitleParts.push(ex.section);
  if (ex.sectionRir) subtitleParts.push(ex.sectionRir);
  if (ex.groupId) {
    subtitleParts.push(ex.groupType === 'obwod' ? 'Obwód' : 'Superseria');
  }

  const targetStr = ex.setsLabel
    ? ex.repRange
      ? `${ex.setsLabel} × ${ex.repRange}`
      : formatPolishSets(ex.setsLabel)
    : ex.repRange || '';

  const weightModeLabel = !ex.trackWeight
    ? ''
    : weightMode === 'barbell'
    ? `Sztanga · gryf ${formatWeight(barWeight)} kg`
    : weightMode === 'pair'
    ? 'Na stronę × 2'
    : 'Ciężar łączny';

  const restSeconds = ex.restSeconds > 0 ? ex.restSeconds : ex.groupRestSeconds > 0 ? ex.groupRestSeconds : 0;
  const restLabel = ex.restText || ex.groupRestAfter || '';

  const safeVideo =
    ex.videoUrl && /^https?:\/\//i.test(ex.videoUrl.trim()) ? ex.videoUrl.trim() : '';

  const planNote = (ex.notes || '').trim();
  const userNote = (lastLog?.note || '').trim();

  const historyHtml =
    recentEntries.length === 0
      ? `<p class="detail-empty">Brak zapisanych wyników dla tego ćwiczenia.</p>`
      : `
        <div class="detail-history-list">
          ${recentEntries
            .map(
              (entry) => `
            <div class="detail-history-row">
              <div class="detail-history-date">${escapeHtml(formatFullDate(entry.date))}</div>
              <div class="history-sets-wrap">
                ${entry.sets
                  .map((s) => {
                    const wStr = formatSetWeight(s, { includeTotal: true });
                    const lbl =
                      wStr && s.reps
                        ? `${wStr} × ${s.reps}`
                        : wStr
                        ? wStr
                        : s.reps || '✓';
                    return `<span class="set-pill">${escapeHtml(lbl)}</span>`;
                  })
                  .join('')}
              </div>
              ${entry.note ? `<div class="history-ex-note">${escapeHtml(entry.note)}</div>` : ''}
            </div>
          `
            )
            .join('')}
        </div>
      `;

  openModal(`
    <div class="modal-sheet">
      <div class="modal-header">
        <div style="min-width:0">
          <h2 class="detail-title">
            ${ex.code ? `<span class="ex-code simple-ex-code">${escapeHtml(ex.code)}</span>` : ''}
            <span>${escapeHtml(ex.name)}</span>
          </h2>
          ${subtitleParts.length > 0 ? `<div class="helper-text" style="margin-top:3px">${escapeHtml(subtitleParts.join(' · '))}</div>` : ''}
        </div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Zamknij">${ICONS.close}</button>
      </div>

      <div class="modal-body detail-body">
        <div class="detail-meta-strip">
          ${targetStr ? `<span class="target-badge">${escapeHtml(targetStr)}</span>` : ''}
          ${
            restLabel && restSeconds > 0
              ? `<button type="button" class="simple-rest-btn" data-action="start-timer" data-seconds="${restSeconds}" data-label="${escapeHtml(ex.name)}">${ICONS.clock} ${escapeHtml(restLabel)}</button>`
              : restLabel
              ? `<span class="simple-rest-static">${ICONS.clock} ${escapeHtml(restLabel)}</span>`
              : ''
          }
          ${weightModeLabel ? `<span class="target-badge">${escapeHtml(weightModeLabel)}</span>` : ''}
        </div>

        ${
          planNote
            ? `
          <div class="detail-section">
            <div class="detail-section-title">Uwagi techniczne</div>
            <div class="detail-cue-box">${escapeHtml(planNote)}</div>
          </div>
        `
            : ''
        }

        ${
          safeVideo
            ? `
          <a class="btn btn-secondary btn-sm detail-video-btn" href="${escapeHtml(safeVideo)}" target="_blank" rel="noopener noreferrer">
            ${ICONS.video}
            <span>Zobacz filmik z techniką</span>
          </a>
        `
            : ''
        }

        ${
          userNote
            ? `
          <div class="detail-section">
            <div class="detail-section-title">Twoja ostatnia notatka</div>
            <div class="detail-cue-box detail-user-note">${escapeHtml(userNote)}</div>
          </div>
        `
            : ''
        }

        <div class="detail-section">
          <div class="detail-history-head">
            <span class="detail-section-title">Historia${entries.length > 5 ? ` (ostatnie 5 z ${entries.length})` : ''}</span>
            ${bestWeight !== null ? `<span class="detail-record-badge">Rekord: ${escapeHtml(formatWeight(bestWeight))} kg</span>` : ''}
          </div>
          ${historyHtml}
        </div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="detail-to-edit" data-workout-id="${escapeHtml(workout.id)}" data-exercise-id="${escapeHtml(ex.id)}">Edytuj w planie</button>
        <button type="button" class="btn btn-primary" data-action="detail-to-weight" data-workout-id="${escapeHtml(workout.id)}" data-exercise-id="${escapeHtml(ex.id)}">${ex.trackWeight ? 'Zapisz ciężar' : 'Zapisz wynik'}</button>
      </div>
    </div>
  `);
}

function openQuickWeightModal(workoutId, exerciseId) {
  const workout = getWorkout(workoutId);
  const ex = workout.exercises.find((e) => e.id === exerciseId);
  if (!ex) return;
  const { weightMode, barWeight } = getExerciseWeightMeta(ex);
  const initialBarWeight = weightMode === 'barbell' ? barWeight : 20;
  const lastLog = getLastExerciseLog(state.history, ex.id);
  const lastSetWithW = lastLog?.sets?.find((s) => getSetNumericWeight(s) !== null);
  const lastWeight = lastSetWithW ? formatWeight(getSetNumericWeight(lastSetWithW)) : '';
  const lastRepsList = (lastLog?.sets || [])
    .map((s) => String(s.reps ?? '').trim())
    .filter(Boolean);
  const uniqueReps = Array.from(new Set(lastRepsList));
  const prefillReps =
    lastRepsList.length > 1
      ? lastRepsList.join(', ')
      : uniqueReps[0] || '';
  const lastSummary = lastLog ? formatLastSetSummary(lastLog.sets, ex.trackWeight) : '';
  const targetStr = ex.setsLabel
    ? ex.repRange
      ? `${ex.setsLabel} × ${ex.repRange}`
      : `${ex.setsLabel} serie`
    : ex.repRange || '';

  const weightLabel = getQuickWeightLabel(weightMode, barWeight);
  const initialPreview = formatTotalPreviewText(lastWeight, weightMode, barWeight);
  const barPresets = [20, 15, 10, 0];

  openModal(`
    <div class="modal-sheet">
      <div class="modal-header">
        <div style="min-width:0">
          <h2>${ex.code ? `${escapeHtml(ex.code)} · ` : ''}${escapeHtml(ex.name)}</h2>
          ${targetStr ? `<div class="helper-text" style="margin-top:2px">Cel: ${escapeHtml(targetStr)}${lastSummary ? ` · Ostatnio (${escapeHtml(formatShortDate(lastLog.date))}): ${escapeHtml(lastSummary)}` : ''}</div>` : ''}
        </div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Zamknij">${ICONS.close}</button>
      </div>
      <form id="quick-weight-form" class="modal-body" data-workout-id="${escapeHtml(workout.id)}" data-exercise-id="${escapeHtml(ex.id)}">
        <div class="qw-mode-row">
          <span class="field-label" style="margin:0">Tryb</span>
          <input type="hidden" id="qw-mode" name="weightMode" value="${escapeHtml(weightMode)}">
          <div class="seg-control" role="group" aria-label="Tryb zapisu ciężaru">
            <button type="button" class="seg-btn ${weightMode === 'total' ? 'active' : ''}" data-action="qw-set-mode" data-mode="total" aria-pressed="${weightMode === 'total'}">Łączny</button>
            <button type="button" class="seg-btn ${weightMode === 'pair' ? 'active' : ''}" data-action="qw-set-mode" data-mode="pair" aria-pressed="${weightMode === 'pair'}">×2</button>
            <button type="button" class="seg-btn ${weightMode === 'barbell' ? 'active' : ''}" data-action="qw-set-mode" data-mode="barbell" aria-pressed="${weightMode === 'barbell'}">Sztanga</button>
          </div>
        </div>

        <div id="qw-bar-row" class="qw-bar-row ${weightMode === 'barbell' ? '' : 'hidden'}">
          <label class="field-label" for="qw-barweight" style="margin-bottom:6px">Masa gryfu (kg)</label>
          <div class="qw-bar-controls">
            <div class="qw-bar-presets">
              ${barPresets
                .map(
                  (kg) =>
                    `<button type="button" class="qw-bar-chip ${Math.abs(initialBarWeight - kg) < 0.001 ? 'active' : ''}" data-action="qw-set-bar" data-bar="${kg}">${kg} kg</button>`
                )
                .join('')}
            </div>
            <input
              id="qw-barweight"
              name="barWeight"
              type="text"
              inputmode="decimal"
              class="field-input qw-bar-input mono"
              value="${escapeHtml(formatWeight(initialBarWeight))}"
              placeholder="kg"
              aria-label="Własna masa gryfu w kg"
              autocomplete="off"
            >
          </div>
        </div>

        <div>
          <label class="field-label" id="qw-weight-label" for="qw-weight">${escapeHtml(weightLabel)}</label>
          <div class="stepper quick-weight-stepper">
            <button type="button" class="step-btn" data-action="modal-step-weight" data-delta="-1" aria-label="Zmniejsz ciężar">−</button>
            <input
              id="qw-weight"
              name="weight"
              type="text"
              inputmode="decimal"
              class="step-input"
              value="${escapeHtml(lastWeight)}"
              placeholder="np. 15"
              autocomplete="off"
            >
            <button type="button" class="step-btn" data-action="modal-step-weight" data-delta="1" aria-label="Zwiększ ciężar">+</button>
          </div>
          <div id="qw-total-preview" class="qw-total-preview ${initialPreview ? '' : 'hidden'}">${escapeHtml(initialPreview)}</div>
        </div>
        <div>
          <label class="field-label" for="qw-reps">Powtórzenia / wynik (opcjonalnie)</label>
          <input
            id="qw-reps"
            name="reps"
            type="text"
            class="field-input"
            value="${escapeHtml(prefillReps)}"
            placeholder="np. 8, 8, 7 lub 10s"
            autocomplete="off"
          >
          <p class="helper-text">Rozdziel przecinkiem, jeśli chcesz zapisać kilka serii (np. 8, 8, 7).</p>
        </div>
        <div>
          <label class="field-label" for="qw-note">Notatka (opcjonalnie)</label>
          <input
            id="qw-note"
            name="note"
            type="text"
            class="field-input"
            value="${escapeHtml(lastLog?.note || '')}"
            placeholder="np. łatwo, następnym razem +2,5 kg"
          >
        </div>
      </form>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Anuluj</button>
        <button type="submit" form="quick-weight-form" class="btn btn-primary">Zapisz</button>
      </div>
    </div>
  `);

  setTimeout(() => {
    const input = document.getElementById(ex.trackWeight ? 'qw-weight' : 'qw-reps');
    if (input) input.focus();
  }, 60);
}

function openQuickTimerModal() {
  const presets = [
    { sec: 30, label: '0:30' },
    { sec: 45, label: '0:45' },
    { sec: 60, label: '1:00' },
    { sec: 90, label: '1:30' },
    { sec: 120, label: '2:00' },
    { sec: 150, label: '2:30' },
    { sec: 180, label: '3:00' },
    { sec: 240, label: '4:00' },
    { sec: 300, label: '5:00' }
  ];
  openModal(`
    <div class="modal-sheet">
      <div class="modal-header">
        <h2>Szybki minutnik przerw</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Zamknij">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div class="preset-grid">
          ${presets
            .map(
              (p) =>
                `<button type="button" class="preset-btn" data-action="pick-timer-preset" data-seconds="${p.sec}">${p.label}</button>`
            )
            .join('')}
        </div>
      </div>
    </div>
  `);
}

function openExerciseModal(workoutId, existingExercise = null) {
  const workout = getWorkout(workoutId);
  const isEdit = Boolean(existingExercise);
  const existingGroups = Array.from(
    new Set(workout.exercises.map((e) => e.groupId).filter(Boolean))
  );
  const ex = existingExercise || {
    code: '',
    name: '',
    section: 'Ćwiczenie główne',
    sectionRir: '',
    groupId: '',
    groupType: 'superseria',
    groupRestAfter: '',
    groupRestSeconds: 90,
    setsCount: 3,
    setsLabel: '3',
    repRange: '6–8',
    restText: 'przerwa 2 min',
    restSeconds: 120,
    notes: '',
    videoUrl: '',
    trackWeight: true
  };

  openModal(`
    <div class="modal-sheet">
      <div class="modal-header">
        <h2>${isEdit ? 'Edytuj ćwiczenie' : `Nowe ćwiczenie (${escapeHtml(workout.name)})`}</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Zamknij">${ICONS.close}</button>
      </div>
      <form id="exercise-form" class="modal-body" data-workout-id="${escapeHtml(workoutId)}" data-exercise-id="${escapeHtml(existingExercise ? existingExercise.id : '')}">
        <div class="form-grid-3">
          <div>
            <label class="field-label" for="ex-f-code">Kod</label>
            <input id="ex-f-code" name="code" class="field-input" value="${escapeHtml(ex.code)}" placeholder="np. 6A">
          </div>
          <div>
            <label class="field-label" for="ex-f-name">Nazwa ćwiczenia *</label>
            <input id="ex-f-name" name="name" class="field-input" required value="${escapeHtml(ex.name)}" placeholder="np. Wyciskanie hantli">
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" for="ex-f-section">Sekcja</label>
            <input id="ex-f-section" name="section" class="field-input" list="sections-datalist" value="${escapeHtml(ex.section || '')}" placeholder="Ćwiczenie główne">
            <datalist id="sections-datalist">
              ${STANDARD_SECTIONS.map((s) => `<option value="${escapeHtml(s)}"></option>`).join('')}
            </datalist>
          </div>
          <div>
            <label class="field-label" for="ex-f-rir">Zapas / RIR</label>
            <input id="ex-f-rir" name="sectionRir" class="field-input" value="${escapeHtml(ex.sectionRir || '')}" placeholder="np. RIR 1–2">
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" for="ex-f-sets">Liczba serii</label>
            <input id="ex-f-sets" name="setsCount" type="number" min="1" max="15" class="field-input" value="${escapeHtml(ex.setsCount || 3)}">
          </div>
          <div>
            <label class="field-label" for="ex-f-setslabel">Etykieta serii</label>
            <input id="ex-f-setslabel" name="setsLabel" class="field-input" value="${escapeHtml(ex.setsLabel || '')}" placeholder="np. 3 lub 1-2">
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" for="ex-f-reps">Zakres powtórzeń</label>
            <input id="ex-f-reps" name="repRange" class="field-input" value="${escapeHtml(ex.repRange || '')}" placeholder="np. 5–9, 8/str, MAX">
          </div>
          <div>
            <label class="field-label" for="ex-f-restsec">Minutnik (sek.)</label>
            <input id="ex-f-restsec" name="restSeconds" type="number" min="0" max="900" step="5" class="field-input" value="${escapeHtml(ex.restSeconds ?? 90)}">
          </div>
        </div>

        <div>
          <label class="field-label" for="ex-f-resttext">Opis przerwy</label>
          <input id="ex-f-resttext" name="restText" class="field-input" value="${escapeHtml(ex.restText || '')}" placeholder="np. przerwa 2–3 min lub 1 min do 6B">
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" for="ex-f-group">Grupa (opcjonalnie)</label>
            <input id="ex-f-group" name="groupId" class="field-input" list="groups-datalist" value="${escapeHtml(ex.groupId || '')}" placeholder="np. c-g1">
            <datalist id="groups-datalist">
              ${existingGroups.map((g) => `<option value="${escapeHtml(g)}"></option>`).join('')}
            </datalist>
            <p class="helper-text">Ten sam ID łączy ćwiczenia w superserię / obwód.</p>
          </div>
          <div>
            <label class="field-label" for="ex-f-grouptype">Typ grupy</label>
            <select id="ex-f-grouptype" name="groupType" class="field-select">
              <option value="superseria" ${ex.groupType === 'superseria' ? 'selected' : ''}>Superseria</option>
              <option value="obwod" ${ex.groupType === 'obwod' ? 'selected' : ''}>Obwód</option>
            </select>
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" for="ex-f-grouprest">Przerwa po grupie (tekst)</label>
            <input id="ex-f-grouprest" name="groupRestAfter" class="field-input" value="${escapeHtml(ex.groupRestAfter || '')}" placeholder="np. przerwa 1–2 min">
          </div>
          <div>
            <label class="field-label" for="ex-f-grouprestsec">Przerwa po grupie (sek.)</label>
            <input id="ex-f-grouprestsec" name="groupRestSeconds" type="number" min="0" max="900" step="5" class="field-input" value="${escapeHtml(ex.groupRestSeconds ?? 0)}">
          </div>
        </div>

        <div>
          <label class="field-label" for="ex-f-notes">Uwagi / technika</label>
          <textarea id="ex-f-notes" name="notes" class="field-textarea" placeholder="np. zawsze ruch inicjuj z łopatki">${escapeHtml(ex.notes || '')}</textarea>
        </div>

        <div>
          <label class="field-label" for="ex-f-video">Link do filmiku (opcjonalnie)</label>
          <input id="ex-f-video" name="videoUrl" type="url" class="field-input" value="${escapeHtml(ex.videoUrl || '')}" placeholder="https://...">
        </div>

        <label class="checkbox-row">
          <input type="checkbox" name="trackWeight" ${ex.trackWeight ? 'checked' : ''}>
          <span>Śledź ciężar (kg)</span>
        </label>

        <div>
          <label class="field-label" for="ex-f-weightmode">Sposób zapisu ciężaru</label>
          <select id="ex-f-weightmode" name="weightMode" class="field-select">
            <option value="total" ${(!ex.weightMode || ex.weightMode === 'total') ? 'selected' : ''}>Łączny (wyciąg / kettle / 1 szt.)</option>
            <option value="pair" ${ex.weightMode === 'pair' ? 'selected' : ''}>Na stronę × 2 (hantle / maszyna)</option>
            <option value="barbell" ${ex.weightMode === 'barbell' ? 'selected' : ''}>Sztanga (talerze × 2 + gryf)</option>
          </select>
        </div>

        <div id="ex-f-barweight-wrap" class="${ex.weightMode === 'barbell' ? '' : 'hidden'}">
          <label class="field-label" for="ex-f-barweight">Masa gryfu (kg)</label>
          <input id="ex-f-barweight" name="barWeight" type="number" min="0" max="60" step="0.5" class="field-input" value="${escapeHtml(ex.weightMode === 'barbell' ? (ex.barWeight ?? 20) : 20)}">
        </div>
      </form>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Anuluj</button>
        <button type="submit" form="exercise-form" class="btn btn-primary">${isEdit ? 'Zapisz zmiany' : 'Dodaj'}</button>
      </div>
    </div>
  `);
}

// ---------- Actions ----------
function handleAction(action, target) {
  switch (action) {
    case 'select-workout': {
      state.activeWorkoutId = target.dataset.workoutId;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }

    case 'select-plan-workout': {
      state.planWorkoutId = target.dataset.workoutId;
      render();
      break;
    }

    case 'add-first-exercise': {
      const wId = target.dataset.workoutId;
      state.tab = 'plan';
      state.planWorkoutId = wId;
      render();
      openExerciseModal(wId, null);
      break;
    }

    case 'toggle-warmup-done': {
      const draft = ensureDraft(state.activeWorkoutId);
      draft.warmupDone = !draft.warmupDone;
      if (draft.warmupDone) markDraftStarted(state.activeWorkoutId);
      persistDraft(state.activeWorkoutId);
      const card = document.getElementById('warmup-card');
      if (card) card.classList.toggle('done', draft.warmupDone);
      break;
    }

    case 'toggle-warmup-expand': {
      state.warmupExpanded = !state.warmupExpanded;
      renderWorkoutTab();
      break;
    }

    case 'start-timer': {
      const sec = Number(target.dataset.seconds) || 60;
      const label = target.dataset.label || 'Przerwa';
      restTimer.start(sec, label);
      break;
    }

    case 'pick-timer-preset': {
      const sec = Number(target.dataset.seconds) || 60;
      restTimer.start(sec, 'Przerwa');
      closeModal();
      break;
    }

    case 'close-modal': {
      closeModal();
      break;
    }

    case 'copy-last': {
      const exId = target.dataset.exerciseId;
      const lastLog = getLastExerciseLog(state.history, exId);
      if (!lastLog) return;
      const draft = ensureDraft(state.activeWorkoutId);
      const exDraft = draft.exercises[exId];
      if (!exDraft) return;
      markDraftStarted(state.activeWorkoutId);
      exDraft.sets = lastLog.sets.map((s) => {
        const w = getSetNumericWeight(s);
        return {
          weight: w !== null ? formatWeight(w) : '',
          reps: s.reps ?? '',
          done: false
        };
      });
      if (exDraft.sets.some((s) => s.weight !== '')) {
        exDraft.showWeight = true;
      }
      persistDraft(state.activeWorkoutId);
      renderWorkoutTab();
      updateLiveProgressUI();
      showToast('Przepisano ostatnie ciężary i powtórzenia');
      break;
    }

    case 'step-weight': {
      const exId = target.dataset.exerciseId;
      const idx = Number(target.dataset.setIndex);
      const dir = Number(target.dataset.delta);
      const draft = ensureDraft(state.activeWorkoutId);
      const exDraft = draft.exercises[exId];
      if (!exDraft || !exDraft.sets[idx]) return;
      markDraftStarted(state.activeWorkoutId);
      const step = Number(state.settings.weightStep) || 2.5;
      let current = parseNumber(exDraft.sets[idx].weight);
      if (current === null) {
        const lastLog = getLastExerciseLog(state.history, exId);
        const lastW = getSetNumericWeight(lastLog?.sets?.[idx]);
        current = lastW !== null ? lastW : 0;
      }
      const formatted = formatWeight(Math.max(0, round2(current + dir * step)));
      exDraft.sets[idx].weight = formatted;
      persistDraft(state.activeWorkoutId);
      const input = elMain.querySelector(
        `input[data-field="weight"][data-exercise-id="${CSS.escape(exId)}"][data-set-index="${idx}"]`
      );
      if (input) input.value = formatted;
      break;
    }

    case 'step-reps': {
      const exId = target.dataset.exerciseId;
      const idx = Number(target.dataset.setIndex);
      const dir = Number(target.dataset.delta);
      const workout = getWorkout(state.activeWorkoutId);
      const ex = workout.exercises.find((e) => e.id === exId);
      const draft = ensureDraft(state.activeWorkoutId);
      const exDraft = draft.exercises[exId];
      if (!exDraft || !exDraft.sets[idx]) return;
      markDraftStarted(state.activeWorkoutId);
      let current = parseNumber(exDraft.sets[idx].reps);
      if (current === null) {
        const lastLog = getLastExerciseLog(state.history, exId);
        const lastR = parseNumber(lastLog?.sets?.[idx]?.reps);
        const fallback = getDefaultRepNumber(ex?.repRange) ?? 1;
        current = lastR !== null ? lastR : dir > 0 ? fallback - 1 : fallback + 1;
      }
      const nextVal = Math.max(0, Math.round(current + dir));
      exDraft.sets[idx].reps = String(nextVal);
      persistDraft(state.activeWorkoutId);
      const input = elMain.querySelector(
        `input[data-field="reps"][data-exercise-id="${CSS.escape(exId)}"][data-set-index="${idx}"]`
      );
      if (input) input.value = String(nextVal);
      break;
    }

    case 'toggle-set-done': {
      const exId = target.dataset.exerciseId;
      const idx = Number(target.dataset.setIndex);
      const workout = getWorkout(state.activeWorkoutId);
      const ex = workout.exercises.find((e) => e.id === exId);
      const draft = ensureDraft(state.activeWorkoutId);
      const exDraft = draft.exercises[exId];
      if (!exDraft || !exDraft.sets[idx]) return;
      markDraftStarted(state.activeWorkoutId);
      const nextDone = !exDraft.sets[idx].done;
      exDraft.sets[idx].done = nextDone;
      persistDraft(state.activeWorkoutId);

      const row = elMain.querySelector(`[data-set-row="${CSS.escape(exId)}-${idx}"]`);
      if (row) row.classList.toggle('done', nextDone);
      target.setAttribute('aria-pressed', String(nextDone));
      updateLiveProgressUI();

      // Update draft dot on active pill if needed
      const activePill = elMain.querySelector(`.workout-pill[data-workout-id="${CSS.escape(workout.id)}"]`);
      if (activePill && !activePill.querySelector('.draft-dot') && draftHasProgress(workout.id)) {
        const dot = document.createElement('span');
        dot.className = 'draft-dot';
        activePill.prepend(dot);
      }

      if (nextDone && state.settings.autoStartTimer && ex) {
        const timerSec = ex.restSeconds > 0 ? ex.restSeconds : ex.groupRestSeconds > 0 ? ex.groupRestSeconds : 0;
        const timerLabel = ex.restSeconds > 0 ? ex.restText || ex.name : ex.groupRestAfter || ex.name;
        if (timerSec > 0) {
          restTimer.start(timerSec, timerLabel);
        }
      }
      break;
    }

    case 'add-set': {
      const exId = target.dataset.exerciseId;
      const draft = ensureDraft(state.activeWorkoutId);
      const exDraft = draft.exercises[exId];
      if (!exDraft) return;
      const prev = exDraft.sets[exDraft.sets.length - 1];
      exDraft.sets.push({
        weight: prev ? prev.weight : '',
        reps: '',
        done: false
      });
      persistDraft(state.activeWorkoutId);
      renderWorkoutTab();
      updateLiveProgressUI();
      break;
    }

    case 'remove-set': {
      const exId = target.dataset.exerciseId;
      const draft = ensureDraft(state.activeWorkoutId);
      const exDraft = draft.exercises[exId];
      if (!exDraft || exDraft.sets.length <= 1) return;
      exDraft.sets.pop();
      persistDraft(state.activeWorkoutId);
      renderWorkoutTab();
      updateLiveProgressUI();
      break;
    }

    case 'toggle-weight-col': {
      const exId = target.dataset.exerciseId;
      const draft = ensureDraft(state.activeWorkoutId);
      const exDraft = draft.exercises[exId];
      if (!exDraft) return;
      exDraft.showWeight = !exDraft.showWeight;
      persistDraft(state.activeWorkoutId);
      renderWorkoutTab();
      break;
    }

    case 'open-exercise-detail': {
      openExerciseDetailModal(state.activeWorkoutId, target.dataset.exerciseId);
      break;
    }

    case 'detail-to-weight': {
      openQuickWeightModal(target.dataset.workoutId, target.dataset.exerciseId);
      break;
    }

    case 'detail-to-edit': {
      const w = getWorkout(target.dataset.workoutId);
      const ex = w.exercises.find((e) => e.id === target.dataset.exerciseId);
      if (ex) openExerciseModal(w.id, ex);
      break;
    }

    case 'toggle-ex-note': {
      const exId = target.dataset.exerciseId;
      if (state.openNotes.has(exId)) {
        state.openNotes.delete(exId);
      } else {
        state.openNotes.add(exId);
      }
      renderWorkoutTab();
      break;
    }

    case 'finish-workout': {
      const workout = getWorkout(state.activeWorkoutId);
      const draft = ensureDraft(workout.id);
      const recordedExercises = [];

      for (const ex of workout.exercises) {
        const exDraft = draft.exercises[ex.id];
        if (!exDraft) continue;
        const filledSets = exDraft.sets
          .filter((s) => s.done || s.weight !== '' || s.reps !== '')
          .map((s) => buildSetRecord(s, ex));
        const hasNote = exDraft.note && exDraft.note.trim() !== '';
        if (filledSets.length > 0 || hasNote) {
          recordedExercises.push({
            exerciseId: ex.id,
            code: ex.code || '',
            name: ex.name,
            sets: filledSets,
            note: (exDraft.note || '').trim()
          });
        }
      }

      if (recordedExercises.length === 0) {
        showToast('Zaznacz lub wpisz przynajmniej jedną serię przed zapisem', true);
        return;
      }

      const durationMinutes = draft.startedAt
        ? Math.max(1, Math.round((Date.now() - new Date(draft.startedAt).getTime()) / 60000))
        : null;

      const session = {
        id: generateId('ses'),
        workoutId: workout.id,
        workoutName: workout.name,
        date: new Date().toISOString(),
        durationMinutes,
        note: (draft.note || '').trim(),
        exercises: recordedExercises
      };

      state.history = saveCompletedSession(session, state.history);
      delete state.drafts[workout.id];
      state.openNotes.clear();
      restTimer.stop();
      state.expandedSessions.add(session.id);

      showToast(`${workout.name} zapisany w historii!`);
      renderWorkoutTab();
      updateLiveProgressUI();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }

    case 'reset-draft': {
      const wId = state.activeWorkoutId;
      if (!window.confirm('Wyczyścić wszystkie wpisane dane z bieżącego treningu?')) return;
      clearDraft(wId);
      delete state.drafts[wId];
      state.openNotes.clear();
      renderWorkoutTab();
      updateLiveProgressUI();
      showToast('Wyczyszczono bieżący trening');
      break;
    }

    case 'set-history-tab': {
      state.historyTab = target.dataset.sub;
      renderHistoryTab();
      break;
    }

    case 'toggle-session': {
      const sId = target.dataset.sessionId;
      if (state.expandedSessions.has(sId)) {
        state.expandedSessions.delete(sId);
      } else {
        state.expandedSessions.add(sId);
      }
      renderHistoryTab();
      break;
    }

    case 'delete-session': {
      const sId = target.dataset.sessionId;
      if (!window.confirm('Usunąć ten trening z historii?')) return;
      state.history = deleteSession(sId, state.history);
      state.expandedSessions.delete(sId);
      renderHistoryTab();
      showToast('Usunięto wpis z historii');
      break;
    }

    case 'open-add-exercise': {
      openExerciseModal(target.dataset.workoutId, null);
      break;
    }

    case 'open-edit-exercise': {
      const w = getWorkout(target.dataset.workoutId);
      const ex = w.exercises.find((e) => e.id === target.dataset.exerciseId);
      if (ex) openExerciseModal(w.id, ex);
      break;
    }

    case 'move-exercise': {
      const w = getWorkout(target.dataset.workoutId);
      const idx = Number(target.dataset.index);
      const dir = Number(target.dataset.dir);
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= w.exercises.length) return;
      const [item] = w.exercises.splice(idx, 1);
      w.exercises.splice(nextIdx, 0, item);
      savePlan(state.plan);
      renderPlanTab();
      break;
    }

    case 'delete-exercise': {
      const w = getWorkout(target.dataset.workoutId);
      const ex = w.exercises.find((e) => e.id === target.dataset.exerciseId);
      if (!ex) return;
      if (!window.confirm(`Usunąć ćwiczenie „${ex.name}” z ${w.name}?`)) return;
      w.exercises = w.exercises.filter((e) => e.id !== ex.id);
      savePlan(state.plan);
      renderPlanTab();
      showToast('Usunięto ćwiczenie');
      break;
    }

    case 'set-view-mode': {
      state.settings.viewMode = target.dataset.mode === 'log' ? 'log' : 'simple';
      saveSettings(state.settings);
      render();
      break;
    }

    case 'open-quick-weight': {
      openQuickWeightModal(state.activeWorkoutId, target.dataset.exerciseId);
      break;
    }

    case 'qw-set-mode': {
      const modeInput = document.getElementById('qw-mode');
      if (!modeInput) return;
      modeInput.value = ['total', 'pair', 'barbell'].includes(target.dataset.mode)
        ? target.dataset.mode
        : 'total';
      syncQuickWeightModalUI();
      break;
    }

    case 'qw-set-bar': {
      const barInput = document.getElementById('qw-barweight');
      if (!barInput) return;
      barInput.value = formatWeight(Number(target.dataset.bar) || 0);
      syncQuickWeightModalUI();
      break;
    }

    case 'modal-step-weight': {
      const input = document.getElementById('qw-weight');
      if (!input) return;
      const dir = Number(target.dataset.delta);
      const step = Number(state.settings.weightStep) || 2.5;
      const current = parseNumber(input.value) ?? 0;
      input.value = formatWeight(Math.max(0, round2(current + dir * step)));
      syncQuickWeightModalUI();
      break;
    }

    case 'set-theme': {
      state.settings.theme = target.dataset.theme === 'light' ? 'light' : 'dark';
      saveSettings(state.settings);
      applyTheme();
      renderPlanTab();
      break;
    }

    case 'set-weight-step': {
      state.settings.weightStep = Number(target.dataset.step) || 2.5;
      saveSettings(state.settings);
      renderPlanTab();
      break;
    }

    case 'toggle-setting': {
      const key = target.dataset.key;
      state.settings[key] = !state.settings[key];
      if (key === 'soundEnabled') {
        restTimer.setSoundEnabled(state.settings.soundEnabled);
      }
      saveSettings(state.settings);
      renderPlanTab();
      break;
    }

    case 'export-backup': {
      exportAllData({
        plan: state.plan,
        history: state.history,
        settings: state.settings
      });
      showToast('Pobrano kopię zapasową JSON');
      break;
    }

    case 'import-backup': {
      elImportInput.value = '';
      elImportInput.click();
      break;
    }

    case 'reset-default-plan': {
      if (!window.confirm('Przywrócić przykładowy plan A/B/C? Historia treningów zostanie zachowana.')) return;
      state.plan = resetPlanToDefault();
      state.drafts = {};
      state.openNotes.clear();
      for (const w of state.plan.workouts) clearDraft(w.id);
      renderPlanTab();
      showToast('Przywrócono przykładowy plan');
      break;
    }

    case 'clear-plan-empty': {
      if (!window.confirm('Wyczyścić cały plan (puste Treningi A, B i C)? Historia treningów zostanie zachowana.')) return;
      state.plan = clearPlanToEmpty();
      state.drafts = {};
      state.openNotes.clear();
      renderPlanTab();
      showToast('Wyczyszczono plan do pustych A/B/C');
      break;
    }
  }
}

// ---------- Event Delegation ----------
document.addEventListener('click', (e) => {
  const actionEl = e.target.closest('[data-action]');
  if (actionEl) {
    handleAction(actionEl.dataset.action, actionEl);
    return;
  }

  const navTab = e.target.closest('.nav-tab');
  if (navTab) {
    state.tab = navTab.dataset.tab;
    render();
    window.scrollTo({ top: 0 });
    return;
  }

  if (e.target === elModalRoot) {
    closeModal();
  }
});

// Input updates — NEVER re-render DOM on input so keyboard focus stays intact on mobile
elMain.addEventListener('input', (e) => {
  const target = e.target;
  if (target.id === 'session-note-input') {
    const draft = ensureDraft(state.activeWorkoutId);
    draft.note = target.value;
    persistDraft(state.activeWorkoutId);
    return;
  }
  const field = target.dataset.field;
  if (!field) return;
  const exId = target.dataset.exerciseId;
  const draft = ensureDraft(state.activeWorkoutId);
  const exDraft = draft.exercises[exId];
  if (!exDraft) return;

  if (field === 'weight' || field === 'reps') {
    const idx = Number(target.dataset.setIndex);
    if (!exDraft.sets[idx]) return;
    markDraftStarted(state.activeWorkoutId);
    exDraft.sets[idx][field] = target.value;
    persistDraft(state.activeWorkoutId);
  } else if (field === 'ex-note') {
    exDraft.note = target.value;
    persistDraft(state.activeWorkoutId);
  }
});

elMain.addEventListener('change', (e) => {
  if (e.target.id === 'progress-ex-select') {
    state.progressExerciseId = e.target.value;
    renderHistoryTab();
  }
});

elModalRoot.addEventListener('input', (e) => {
  if (e.target.id === 'qw-weight' || e.target.id === 'qw-barweight') {
    syncQuickWeightModalUI();
  }
});

elModalRoot.addEventListener('change', (e) => {
  if (e.target.id === 'ex-f-weightmode') {
    const wrap = document.getElementById('ex-f-barweight-wrap');
    if (wrap) wrap.classList.toggle('hidden', e.target.value !== 'barbell');
  }
});

// Form submit for Quick Weight and Add/Edit Exercise modals
document.addEventListener('submit', (e) => {
  if (e.target.id === 'quick-weight-form') {
    e.preventDefault();
    const form = e.target;
    const workout = getWorkout(form.dataset.workoutId);
    const exercise = workout.exercises.find((ex) => ex.id === form.dataset.exerciseId);
    if (!exercise) return;
    const fd = new FormData(form);
    const weight = String(fd.get('weight') || '').trim();
    const repsText = String(fd.get('reps') || '').trim();
    const note = String(fd.get('note') || '').trim();

    const nextModeRaw = String(fd.get('weightMode') || 'total');
    const nextMode = ['total', 'pair', 'barbell'].includes(nextModeRaw) ? nextModeRaw : 'total';
    const nextBarWeight =
      nextMode === 'barbell'
        ? Math.max(0, round2(parseNumber(fd.get('barWeight')) ?? 0))
        : 0;
    const modeChanged =
      (exercise.weightMode || 'total') !== nextMode ||
      Number(exercise.barWeight || 0) !== nextBarWeight;

    if (!weight && !repsText && !note && !modeChanged) {
      showToast('Wpisz ciężar, wynik lub notatkę', true);
      return;
    }

    exercise.weightMode = nextMode;
    exercise.barWeight = nextBarWeight;
    if (weight) exercise.trackWeight = true;
    savePlan(state.plan);

    if (weight || repsText || note) {
      state.history = saveQuickExerciseLog(
        {
          workoutId: workout.id,
          workoutName: workout.name,
          exercise,
          weight,
          repsText,
          note
        },
        state.history
      );
      showToast('Zapisano ciężar');
    } else {
      showToast('Zapisano ustawienia gryfu');
    }
    closeModal();
    render();
    return;
  }

  if (e.target.id !== 'exercise-form') return;
  e.preventDefault();
  const form = e.target;
  const workoutId = form.dataset.workoutId;
  const existingId = form.dataset.exerciseId;
  const workout = getWorkout(workoutId);
  const fd = new FormData(form);

  const name = String(fd.get('name') || '').trim();
  if (!name) {
    showToast('Podaj nazwę ćwiczenia', true);
    return;
  }

  const setsCount = Math.max(1, Math.min(15, Number(fd.get('setsCount')) || 3));
  const groupId = String(fd.get('groupId') || '').trim() || null;

  const updated = {
    id: existingId || generateId(workoutId.toLowerCase()),
    code: String(fd.get('code') || '').trim(),
    name,
    section: String(fd.get('section') || '').trim() || 'Ćwiczenia',
    sectionRir: String(fd.get('sectionRir') || '').trim(),
    groupId,
    groupType: groupId ? String(fd.get('groupType') || 'superseria') : null,
    groupRestAfter: groupId ? String(fd.get('groupRestAfter') || '').trim() || null : null,
    groupRestSeconds: groupId ? Math.max(0, Number(fd.get('groupRestSeconds')) || 0) : 0,
    setsCount,
    setsLabel: String(fd.get('setsLabel') || '').trim() || String(setsCount),
    repRange: String(fd.get('repRange') || '').trim(),
    restText: String(fd.get('restText') || '').trim(),
    restSeconds: Math.max(0, Number(fd.get('restSeconds')) || 0),
    notes: String(fd.get('notes') || '').trim(),
    videoUrl: String(fd.get('videoUrl') || '').trim(),
    trackWeight: form.elements.trackWeight.checked,
    weightMode: ['total', 'pair', 'barbell'].includes(String(fd.get('weightMode')))
      ? String(fd.get('weightMode'))
      : 'total',
    barWeight:
      String(fd.get('weightMode')) === 'barbell'
        ? Math.max(0, round2(Number(fd.get('barWeight')) || 0))
        : 0
  };

  if (existingId) {
    const idx = workout.exercises.findIndex((ex) => ex.id === existingId);
    if (idx !== -1) workout.exercises[idx] = updated;
    showToast('Zapisano zmiany w ćwiczeniu');
  } else {
    workout.exercises.push(updated);
    showToast(`Dodano ćwiczenie do ${workout.name}`);
  }

  savePlan(state.plan);
  // Keep draft aligned if user changed trackWeight or added sets
  if (state.drafts[workoutId]?.exercises?.[updated.id]) {
    state.drafts[workoutId].exercises[updated.id].showWeight = updated.trackWeight;
    persistDraft(workoutId);
  }
  closeModal();
  render();
});

// Header buttons
document.getElementById('btn-mode-toggle').addEventListener('click', () => {
  const nextMode = state.settings.viewMode === 'log' ? 'simple' : 'log';
  state.settings.viewMode = nextMode;
  saveSettings(state.settings);
  if (state.tab !== 'workout') {
    state.tab = 'workout';
  }
  render();
  showToast(nextMode === 'log' ? 'Widok: Dziennik' : 'Widok: Ściąga');
});
document.getElementById('btn-quick-timer').addEventListener('click', openQuickTimerModal);
document.getElementById('btn-theme-toggle').addEventListener('click', () => {
  state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
  saveSettings(state.settings);
  applyTheme();
  if (state.tab === 'plan') renderPlanTab();
});

// Floating timer controls
document.getElementById('timer-minus').addEventListener('click', () => restTimer.adjust(-15));
document.getElementById('timer-plus').addEventListener('click', () => restTimer.adjust(15));
document.getElementById('timer-pause').addEventListener('click', () => restTimer.togglePause());
document.getElementById('timer-stop').addEventListener('click', () => restTimer.stop());

// JSON Import handler
elImportInput.addEventListener('change', () => {
  const file = elImportInput.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = importAllData(String(reader.result || ''), {
        history: state.history,
        settings: state.settings
      });
      state.plan = imported.plan;
      state.history = imported.history;
      state.settings = imported.settings;
      state.drafts = {};
      state.openNotes.clear();
      for (const w of state.plan.workouts) clearDraft(w.id);

      const firstWorkoutId = state.plan.workouts[0]?.id || 'A';
      if (!state.plan.workouts.some((w) => w.id === state.activeWorkoutId)) {
        state.activeWorkoutId = firstWorkoutId;
      }
      if (!state.plan.workouts.some((w) => w.id === state.planWorkoutId)) {
        state.planWorkoutId = firstWorkoutId;
      }
      state.tab = 'workout';

      restTimer.setSoundEnabled(state.settings.soundEnabled);
      applyTheme();
      render();
      window.scrollTo({ top: 0 });
      showToast(
        imported.mode === 'plan-only'
          ? 'Zaimportowano plan (historia zachowana)!'
          : 'Zaimportowano pełną kopię zapasową!'
      );
    } catch (err) {
      showToast(err.message || 'Błąd importu pliku', true);
    }
  };
  reader.onerror = () => showToast('Nie udało się odczytać pliku', true);
  reader.readAsText(file);
});

// Close modal on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !elModalRoot.classList.contains('hidden')) {
    closeModal();
  }
});

// Register Service Worker for offline PWA use
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Rejestracja Service Workera nie powiodła się:', err);
    });
  });
}

// Initial boot
applyTheme();
render();
