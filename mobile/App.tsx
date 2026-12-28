import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  buildSetRecord,
  cloneDefaultPlan,
  DEFAULT_SETTINGS,
  generateId,
  getDefaultRepNumber,
  getLastExerciseLog,
  hasSetContent,
  normalizeWorkoutId,
  type AppSettings,
  type ImportResult,
  type PlanExercise,
  type TrainingPlan,
  type WeightMode,
  type WorkoutDay,
  type WorkoutDraft,
  type WorkoutSession,
} from '../shared';
import { BottomNav, type AppTab } from './src/components/BottomNav';
import { ExerciseDetailModal } from './src/components/ExerciseDetailModal';
import { ExerciseEditorModal } from './src/components/ExerciseEditorModal';
import { Header } from './src/components/Header';
import { HistoryTab } from './src/components/HistoryTab';
import { PlanTab } from './src/components/PlanTab';
import { QuickTimerModal } from './src/components/QuickTimerModal';
import { RestTimerBar } from './src/components/RestTimerBar';
import { WorkoutTab } from './src/components/WorkoutTab';
import { useRestTimer } from './src/hooks/useRestTimer';
import { mobileDb } from './src/lib/sqlite-db';
import { getTheme } from './src/theme';

function buildInitialDraftForWorkout(
  workout: WorkoutDay,
  history: WorkoutSession[]
): WorkoutDraft {
  const exercises: WorkoutDraft['exercises'] = {};
  for (const ex of workout.exercises) {
    const last = getLastExerciseLog(history, ex.id);
    const count = Math.max(1, ex.setsCount || 1);
    const defaultRep = getDefaultRepNumber(ex.repRange);
    const sets = Array.from({ length: count }, (_, idx) => {
      const prevSet = last?.sets?.[idx] ?? last?.sets?.[last.sets.length - 1];
      return buildSetRecord(
        {
          weight: ex.trackWeight ? prevSet?.weight ?? null : null,
          reps: prevSet?.reps || defaultRep,
          done: false,
        },
        ex
      );
    });
    exercises[ex.id] = { sets, note: '' };
  }
  return { startedAt: null, note: '', exercises };
}

function CiezaryAppShell() {
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<TrainingPlan>(() => cloneDefaultPlan());
  const [history, setHistory] = useState<WorkoutSession[]>([]);
  const [drafts, setDrafts] = useState<Record<string, WorkoutDraft>>({});
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });
  const [activeTab, setActiveTab] = useState<AppTab>('workout');
  const [activeWorkoutId, setActiveWorkoutId] = useState('A');

  const [detailTarget, setDetailTarget] = useState<{
    workoutId: string;
    exerciseId: string;
  } | null>(null);
  const [editorTarget, setEditorTarget] = useState<{
    workoutId: string;
    exercise: PlanExercise | null;
  } | null>(null);
  const [quickTimerOpen, setQuickTimerOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const theme = useMemo(() => getTheme(settings.theme), [settings.theme]);
  const { timer, start: startRest, adjust: adjustRest, togglePause, stop: stopRest } =
    useRestTimer(settings.soundEnabled);

  const showToast = useCallback((msg: string, isError = false) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ msg, isError });
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    let alive = true;
    mobileDb
      .loadAllState()
      .then((loaded) => {
        if (!alive) return;
        setPlan(loaded.plan);
        setHistory(loaded.history);
        setDrafts(loaded.drafts);
        setSettings(loaded.settings);
        setActiveWorkoutId(normalizeWorkoutId(loaded.plan));
        setReady(true);
      })
      .catch(() => {
        if (!alive) return;
        setReady(true);
      });
    return () => {
      alive = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);

  const activeWorkout = useMemo(
    () => plan.workouts.find((w) => w.id === activeWorkoutId) ?? plan.workouts[0],
    [plan.workouts, activeWorkoutId]
  );

  const activeDraft: WorkoutDraft = useMemo(() => {
    if (!activeWorkout) return { startedAt: null, note: '', exercises: {} };
    const existing = drafts[activeWorkout.id];
    if (existing) {
      const merged = { ...existing.exercises };
      for (const ex of activeWorkout.exercises) {
        if (!merged[ex.id]) {
          merged[ex.id] = buildInitialDraftForWorkout(
            { ...activeWorkout, exercises: [ex] },
            history
          ).exercises[ex.id];
        }
      }
      return { ...existing, exercises: merged };
    }
    return buildInitialDraftForWorkout(activeWorkout, history);
  }, [activeWorkout, drafts, history]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void mobileDb.saveSettings(next);
      return next;
    });
  }, []);

  const persistPlan = useCallback((nextPlan: TrainingPlan) => {
    setPlan(nextPlan);
    void mobileDb.savePlan(nextPlan);
  }, []);

  const ensureDraftCopy = useCallback(
    (workoutId: string): WorkoutDraft => {
      const workout = plan.workouts.find((w) => w.id === workoutId);
      if (!workout) return { startedAt: null, note: '', exercises: {} };
      const existing = drafts[workoutId];
      if (existing) {
        const clone: WorkoutDraft = {
          startedAt: existing.startedAt,
          note: existing.note,
          exercises: { ...existing.exercises },
        };
        for (const ex of workout.exercises) {
          if (!clone.exercises[ex.id]) {
            clone.exercises[ex.id] = buildInitialDraftForWorkout(
              { ...workout, exercises: [ex] },
              history
            ).exercises[ex.id];
          }
        }
        return clone;
      }
      return buildInitialDraftForWorkout(workout, history);
    },
    [plan.workouts, drafts, history]
  );

  const handleUpdateDraftSet = useCallback(
    (
      workoutId: string,
      exercise: PlanExercise,
      setIndex: number,
      patch: { weight?: string; reps?: string; done?: boolean }
    ) => {
      const nextDraft = ensureDraftCopy(workoutId);
      const curEx = nextDraft.exercises[exercise.id] ?? { sets: [], note: '' };
      const sets = [...curEx.sets];
      const prevSet = sets[setIndex] ?? buildSetRecord({}, exercise);
      sets[setIndex] = buildSetRecord(
        {
          weight: patch.weight !== undefined ? patch.weight : prevSet.weight,
          reps: patch.reps !== undefined ? patch.reps : prevSet.reps,
          done: patch.done !== undefined ? patch.done : prevSet.done,
        },
        exercise
      );
      nextDraft.exercises[exercise.id] = { ...curEx, sets };
      if (!nextDraft.startedAt) nextDraft.startedAt = new Date().toISOString();
      setDrafts((prev) => ({ ...prev, [workoutId]: nextDraft }));
      void mobileDb.saveDraft(workoutId, nextDraft);
    },
    [ensureDraftCopy]
  );

  const handleAddDraftSet = useCallback(
    (workoutId: string, exercise: PlanExercise) => {
      const nextDraft = ensureDraftCopy(workoutId);
      const curEx = nextDraft.exercises[exercise.id] ?? { sets: [], note: '' };
      const lastSet = curEx.sets[curEx.sets.length - 1];
      const newSet = buildSetRecord(
        {
          weight: exercise.trackWeight ? lastSet?.weight ?? null : null,
          reps: lastSet?.reps || getDefaultRepNumber(exercise.repRange),
          done: false,
        },
        exercise
      );
      nextDraft.exercises[exercise.id] = {
        ...curEx,
        sets: [...curEx.sets, newSet],
      };
      setDrafts((prev) => ({ ...prev, [workoutId]: nextDraft }));
      void mobileDb.saveDraft(workoutId, nextDraft);
    },
    [ensureDraftCopy]
  );

  const handleRemoveDraftSet = useCallback(
    (workoutId: string, exercise: PlanExercise, setIndex: number) => {
      const nextDraft = ensureDraftCopy(workoutId);
      const curEx = nextDraft.exercises[exercise.id];
      if (!curEx || curEx.sets.length <= 1) return;
      nextDraft.exercises[exercise.id] = {
        ...curEx,
        sets: curEx.sets.filter((_, i) => i !== setIndex),
      };
      setDrafts((prev) => ({ ...prev, [workoutId]: nextDraft }));
      void mobileDb.saveDraft(workoutId, nextDraft);
    },
    [ensureDraftCopy]
  );

  const handleUpdateDraftExerciseNote = useCallback(
    (workoutId: string, exercise: PlanExercise, note: string) => {
      const nextDraft = ensureDraftCopy(workoutId);
      const curEx = nextDraft.exercises[exercise.id] ?? { sets: [], note: '' };
      nextDraft.exercises[exercise.id] = { ...curEx, note };
      setDrafts((prev) => ({ ...prev, [workoutId]: nextDraft }));
      void mobileDb.saveDraft(workoutId, nextDraft);
    },
    [ensureDraftCopy]
  );

  const handleUpdateDraftSessionNote = useCallback(
    (workoutId: string, note: string) => {
      const nextDraft = ensureDraftCopy(workoutId);
      nextDraft.note = note;
      setDrafts((prev) => ({ ...prev, [workoutId]: nextDraft }));
      void mobileDb.saveDraft(workoutId, nextDraft);
    },
    [ensureDraftCopy]
  );

  const handleFinishSession = useCallback(
    async (workout: WorkoutDay) => {
      const draft = ensureDraftCopy(workout.id);
      const loggedExercises = workout.exercises
        .map((ex) => {
          const entry = draft.exercises[ex.id];
          if (!entry) return null;
          const sets = entry.sets.filter(hasSetContent);
          if (sets.length === 0 && !entry.note.trim()) return null;
          return {
            exerciseId: ex.id,
            code: ex.code || '',
            name: ex.name,
            sets,
            note: entry.note.trim(),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (loggedExercises.length === 0) {
        showToast('Uzupełnij przynajmniej jedną serię przed zapisem.', true);
        return;
      }

      const nowIso = new Date().toISOString();
      const durationMinutes = draft.startedAt
        ? Math.max(
            1,
            Math.round((Date.now() - new Date(draft.startedAt).getTime()) / 60000)
          )
        : null;

      const session: WorkoutSession = {
        id: generateId('ses'),
        workoutId: workout.id,
        workoutName: workout.name,
        date: nowIso,
        durationMinutes,
        note: draft.note.trim(),
        exercises: loggedExercises,
      };
      const updated = await mobileDb.saveCompletedSession(session);
      setHistory(updated);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[workout.id];
        return next;
      });
      showToast('Trening zapisany w historii.');
    },
    [ensureDraftCopy, showToast]
  );

  const handleClearDraft = useCallback(
    async (workoutId: string) => {
      const next = await mobileDb.clearDraft(workoutId);
      setDrafts(next);
      showToast('Wyczyszczono szkic.');
    },
    [showToast]
  );

  const handleUpdateWeightMeta = useCallback(
    (
      workoutId: string,
      exerciseId: string,
      patch: { weightMode: WeightMode; barWeight: number }
    ) => {
      const nextPlan: TrainingPlan = {
        ...plan,
        workouts: plan.workouts.map((w) =>
          w.id !== workoutId
            ? w
            : {
                ...w,
                exercises: w.exercises.map((ex) =>
                  ex.id !== exerciseId
                    ? ex
                    : { ...ex, weightMode: patch.weightMode, barWeight: patch.barWeight }
                ),
              }
        ),
      };
      persistPlan(nextPlan);
    },
    [plan, persistPlan]
  );

  const handleSaveQuickLog = useCallback(
    async (input: {
      workoutId: string;
      workoutName: string;
      exercise: PlanExercise;
      weight: number | null;
      repsText: string;
      note: string;
    }) => {
      const updated = await mobileDb.saveQuickExerciseLog(input);
      setHistory(updated);
      showToast('Zapisano wynik.');
    },
    [showToast]
  );

  const handleSavePlanExercise = useCallback(
    (workoutId: string, exercise: PlanExercise) => {
      const nextPlan: TrainingPlan = {
        ...plan,
        workouts: plan.workouts.map((w) => {
          if (w.id !== workoutId) return w;
          const exists = w.exercises.some((ex) => ex.id === exercise.id);
          return {
            ...w,
            exercises: exists
              ? w.exercises.map((ex) => (ex.id === exercise.id ? exercise : ex))
              : [...w.exercises, exercise],
          };
        }),
      };
      persistPlan(nextPlan);
      showToast('Zapisano ćwiczenie.');
    },
    [plan, persistPlan, showToast]
  );

  const handleImportResult = useCallback(
    async (result: ImportResult) => {
      const applied = await mobileDb.importBackupPayload(result);
      setPlan(applied.plan);
      setHistory(applied.history);
      setSettings(applied.settings);
      setDrafts(applied.drafts);
      setActiveWorkoutId(normalizeWorkoutId(applied.plan));
      setActiveTab('workout');
    },
    []
  );

  const detailWorkout = useMemo(
    () =>
      detailTarget
        ? plan.workouts.find((w) => w.id === detailTarget.workoutId) ?? null
        : null,
    [plan.workouts, detailTarget]
  );

  const detailExercise = useMemo(
    () =>
      detailWorkout && detailTarget
        ? detailWorkout.exercises.find((e) => e.id === detailTarget.exerciseId) ?? null
        : null,
    [detailWorkout, detailTarget]
  );

  if (!ready) {
    return (
      <View style={[styles.loadingWrap, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.bg }]}
    >
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />

      <Header
        theme={theme}
        viewMode={settings.viewMode}
        onToggleMode={() =>
          updateSettings({ viewMode: settings.viewMode === 'log' ? 'simple' : 'log' })
        }
        onOpenQuickTimer={() => setQuickTimerOpen(true)}
        onToggleTheme={() =>
          updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
      />

      <View style={styles.main}>
        {activeTab === 'workout' ? (
          <WorkoutTab
            theme={theme}
            plan={plan}
            history={history}
            settings={settings}
            activeWorkoutId={activeWorkoutId}
            draft={activeDraft}
            onSelectWorkout={setActiveWorkoutId}
            onOpenExerciseDetail={(workoutId, ex) =>
              setDetailTarget({ workoutId, exerciseId: ex.id })
            }
            onStartRest={startRest}
            onUpdateDraftSet={handleUpdateDraftSet}
            onAddDraftSet={handleAddDraftSet}
            onRemoveDraftSet={handleRemoveDraftSet}
            onUpdateDraftExerciseNote={handleUpdateDraftExerciseNote}
            onUpdateDraftSessionNote={handleUpdateDraftSessionNote}
            onFinishSession={(w) => {
              void handleFinishSession(w);
            }}
            onClearDraft={(wid) => {
              void handleClearDraft(wid);
            }}
            onGoToPlan={() => setActiveTab('plan')}
          />
        ) : activeTab === 'history' ? (
          <HistoryTab
            theme={theme}
            plan={plan}
            history={history}
            onDeleteSession={(id) => {
              void mobileDb.deleteSession(id).then((updated) => {
                setHistory(updated);
                showToast('Usunięto wpis.');
              });
            }}
          />
        ) : (
          <PlanTab
            theme={theme}
            plan={plan}
            history={history}
            settings={settings}
            activeWorkoutId={activeWorkoutId}
            onSelectWorkout={setActiveWorkoutId}
            onAddWorkout={(name) => {
              const id = generateId('day');
              persistPlan({
                ...plan,
                workouts: [...plan.workouts, { id, name, exercises: [] }],
              });
              setActiveWorkoutId(id);
              showToast('Dodano dzień treningowy.');
            }}
            onRenameWorkout={(workoutId, name) => {
              persistPlan({
                ...plan,
                workouts: plan.workouts.map((w) =>
                  w.id === workoutId ? { ...w, name } : w
                ),
              });
            }}
            onDeleteWorkout={(workoutId) => {
              const remaining = plan.workouts.filter((w) => w.id !== workoutId);
              if (remaining.length === 0) return;
              const nextPlan = { ...plan, workouts: remaining };
              persistPlan(nextPlan);
              setActiveWorkoutId(normalizeWorkoutId(nextPlan, activeWorkoutId));
              showToast('Usunięto dzień treningowy.');
            }}
            onUpdateWarmupNote={(note) => {
              persistPlan({ ...plan, warmupNote: note });
            }}
            onAddExercise={(workoutId) =>
              setEditorTarget({ workoutId, exercise: null })
            }
            onEditExercise={(workoutId, exercise) =>
              setEditorTarget({ workoutId, exercise })
            }
            onMoveExercise={(workoutId, index, dir) => {
              const nextWorkouts = plan.workouts.map((w) => {
                if (w.id !== workoutId) return w;
                const list = [...w.exercises];
                const target = index + dir;
                if (target < 0 || target >= list.length) return w;
                [list[index], list[target]] = [list[target], list[index]];
                return { ...w, exercises: list };
              });
              persistPlan({ ...plan, workouts: nextWorkouts });
            }}
            onDeleteExercise={(workoutId, exerciseId) => {
              persistPlan({
                ...plan,
                workouts: plan.workouts.map((w) =>
                  w.id !== workoutId
                    ? w
                    : { ...w, exercises: w.exercises.filter((e) => e.id !== exerciseId) }
                ),
              });
              showToast('Usunięto ćwiczenie.');
            }}
            onUpdateSettings={updateSettings}
            onImportResult={handleImportResult}
            onResetPlanToDefault={async () => {
              const next = await mobileDb.resetPlanToDefault();
              setPlan(next);
              setActiveWorkoutId(normalizeWorkoutId(next));
              showToast('Przywrócono plan przykładowy.');
            }}
            onClearPlanToEmpty={async () => {
              const next = await mobileDb.clearPlanToEmpty();
              setPlan(next);
              setDrafts({});
              setActiveWorkoutId(normalizeWorkoutId(next));
              showToast('Wyczyszczono plan.');
            }}
            onNotify={showToast}
          />
        )}
      </View>

      {toast ? (
        <View
          style={[
            styles.toast,
            {
              backgroundColor: toast.isError ? theme.danger : theme.surface3,
              borderColor: toast.isError ? theme.danger : theme.borderStrong,
            },
          ]}
        >
          <Text
            style={[
              styles.toastText,
              { color: toast.isError ? '#ffffff' : theme.text },
            ]}
          >
            {toast.msg}
          </Text>
        </View>
      ) : null}

      <RestTimerBar
        theme={theme}
        timer={timer}
        onAdjust={adjustRest}
        onTogglePause={togglePause}
        onStop={stopRest}
      />

      <BottomNav
        theme={theme}
        activeTab={activeTab}
        bottomInset={insets.bottom}
        onSelectTab={setActiveTab}
      />

      <ExerciseDetailModal
        theme={theme}
        visible={Boolean(detailExercise && detailWorkout)}
        workoutId={detailWorkout?.id ?? activeWorkoutId}
        workoutName={detailWorkout?.name ?? ''}
        exercise={detailExercise}
        history={history}
        settings={settings}
        onClose={() => setDetailTarget(null)}
        onStartRest={startRest}
        onUpdateWeightMeta={handleUpdateWeightMeta}
        onSaveQuickLog={(input) => {
          void handleSaveQuickLog(input);
        }}
        onEditInPlan={(workoutId, exercise) =>
          setEditorTarget({ workoutId, exercise })
        }
      />

      <ExerciseEditorModal
        theme={theme}
        visible={Boolean(editorTarget)}
        existing={editorTarget?.exercise ?? null}
        onClose={() => setEditorTarget(null)}
        onSave={(ex) => {
          if (editorTarget) {
            handleSavePlanExercise(editorTarget.workoutId, ex);
          }
        }}
      />

      <QuickTimerModal
        theme={theme}
        visible={quickTimerOpen}
        onClose={() => setQuickTimerOpen(false)}
        onStart={startRest}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <CiezaryAppShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: {
    flex: 1,
  },
  toast: {
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  toastText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
