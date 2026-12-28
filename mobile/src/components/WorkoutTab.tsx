import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  formatPolishSets,
  formatQuickWeightSummary,
  formatRelativeDate,
  formatSeconds,
  formatWeight,
  getExerciseWeightMeta,
  getLastExerciseLog,
  getLastWorkoutDate,
  groupWorkoutBySections,
  type AppSettings,
  type DraftExercise,
  type PlanExercise,
  type SetRecord,
  type TrainingPlan,
  type WorkoutDay,
  type WorkoutDraft,
  type WorkoutSession,
} from '../../../shared';
import type { AppTheme } from '../theme';

interface WorkoutTabProps {
  theme: AppTheme;
  plan: TrainingPlan;
  history: WorkoutSession[];
  settings: AppSettings;
  activeWorkoutId: string;
  draft: WorkoutDraft;
  onSelectWorkout: (workoutId: string) => void;
  onOpenExerciseDetail: (workoutId: string, exercise: PlanExercise) => void;
  onStartRest: (seconds: number, label: string) => void;
  onUpdateDraftSet: (
    workoutId: string,
    exercise: PlanExercise,
    setIndex: number,
    patch: { weight?: string; reps?: string; done?: boolean }
  ) => void;
  onAddDraftSet: (workoutId: string, exercise: PlanExercise) => void;
  onRemoveDraftSet: (workoutId: string, exercise: PlanExercise, setIndex: number) => void;
  onUpdateDraftExerciseNote: (
    workoutId: string,
    exercise: PlanExercise,
    note: string
  ) => void;
  onUpdateDraftSessionNote: (workoutId: string, note: string) => void;
  onFinishSession: (workout: WorkoutDay) => void;
  onClearDraft: (workoutId: string) => void;
  onGoToPlan: () => void;
}

export function WorkoutTab({
  theme,
  plan,
  history,
  settings,
  activeWorkoutId,
  draft,
  onSelectWorkout,
  onOpenExerciseDetail,
  onStartRest,
  onUpdateDraftSet,
  onAddDraftSet,
  onRemoveDraftSet,
  onUpdateDraftExerciseNote,
  onUpdateDraftSessionNote,
  onFinishSession,
  onClearDraft,
  onGoToPlan,
}: WorkoutTabProps) {
  const [warmupExpanded, setWarmupExpanded] = useState(false);

  const workout = useMemo(
    () =>
      plan.workouts.find((w) => w.id === activeWorkoutId) ?? plan.workouts[0],
    [plan.workouts, activeWorkoutId]
  );

  const sections = useMemo(
    () => groupWorkoutBySections(workout?.exercises ?? []),
    [workout]
  );

  const logStats = useMemo(() => {
    if (!workout) return { done: 0, total: 0 };
    let total = 0;
    let done = 0;
    for (const ex of workout.exercises) {
      const sets = draft.exercises[ex.id]?.sets ?? [];
      total += sets.length;
      done += sets.filter((s) => s.done).length;
    }
    return { done, total };
  }, [workout, draft]);

  if (!workout) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={[styles.emptyTitle, { color: theme.text }]}>
          Brak treningów w planie
        </Text>
        <Pressable
          onPress={onGoToPlan}
          style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
        >
          <Text style={[styles.primaryBtnText, { color: theme.accentInk }]}>
            Przejdź do planu
          </Text>
        </Pressable>
      </View>
    );
  }

  const isLogMode = settings.viewMode === 'log';

  const handleConfirmClearDraft = () => {
    Alert.alert(
      'Wyczyścić bieżący szkic?',
      'Usuniesz wpisane dotąd serie dla tego treningu (historia pozostanie bez zmian).',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Wyczyść',
          style: 'destructive',
          onPress: () => onClearDraft(workout.id),
        },
      ]
    );
  };

  const renderRestChip = (seconds: number, label: string, compact = false) => {
    if (!seconds || seconds <= 0) return null;
    return (
      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          onStartRest(seconds, label);
        }}
        hitSlop={4}
        style={({ pressed }) => [
          styles.restChip,
          compact && styles.restChipCompact,
          { backgroundColor: theme.surface2, borderColor: theme.border },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="timer-outline" size={12} color={theme.textMuted} />
        <Text style={[styles.restChipText, { color: theme.textSecondary }]}>
          {formatSeconds(seconds)}
        </Text>
      </Pressable>
    );
  };

  const renderSimpleExerciseRow = (
    ex: PlanExercise,
    inGroup: boolean,
    isLastInGroup: boolean
  ) => {
    const lastLog = getLastExerciseLog(history, ex.id);
    const weightInfo = formatQuickWeightSummary(lastLog, ex.trackWeight);
    const seriesLabel = inGroup ? ex.repRange || '—' : `${ex.setsLabel || ex.setsCount || '—'} × ${ex.repRange || '—'}`;
    const showRowRest = !inGroup && ex.restSeconds > 0;

    return (
      <Pressable
        key={ex.id}
        onPress={() => onOpenExerciseDetail(workout.id, ex)}
        style={({ pressed }) => [
          inGroup ? styles.groupExRow : styles.singleCard,
          !inGroup && {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
          inGroup && !isLastInGroup && {
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          },
          pressed && { backgroundColor: theme.surface2 },
        ]}
      >
        <View style={styles.exLeftCol}>
          <View style={styles.exTopLine}>
            {ex.code ? (
              <View
                style={[
                  styles.codePill,
                  { backgroundColor: theme.surface2, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.codeText, { color: theme.textSecondary }]}>
                  {ex.code}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.exName, { color: theme.text }]} numberOfLines={2}>
              {ex.name}
            </Text>
          </View>

          <View style={styles.exMetaLine}>
            <Text style={[styles.exScheme, { color: theme.textMuted }]}>
              {seriesLabel}
            </Text>
            {weightInfo.hasWeight ? (
              <View
                style={[
                  styles.weightBadge,
                  weightInfo.isEmpty
                    ? {
                        backgroundColor: theme.surface2,
                        borderColor: theme.borderStrong,
                      }
                    : {
                        backgroundColor: theme.accentSoft,
                        borderColor: theme.accentBorder,
                      },
                ]}
              >
                <Text
                  style={[
                    styles.weightBadgeText,
                    { color: weightInfo.isEmpty ? theme.textMuted : theme.accent },
                  ]}
                >
                  {weightInfo.text}
                </Text>
              </View>
            ) : null}
            {showRowRest ? renderRestChip(ex.restSeconds, ex.name, true) : null}
          </View>
        </View>

        <Ionicons
          name="chevron-forward"
          size={18}
          color={theme.textMuted}
          style={styles.chevron}
        />
      </Pressable>
    );
  };

  const renderLogExerciseCard = (ex: PlanExercise, inGroup: boolean) => {
    const draftEx: DraftExercise = draft.exercises[ex.id] ?? { sets: [], note: '' };
    const sets: SetRecord[] = draftEx.sets ?? [];
    const { weightMode, barWeight } = getExerciseWeightMeta(ex);
    const weightPlaceholder =
      weightMode === 'barbell'
        ? barWeight > 0
          ? `1 str. (+${formatWeight(barWeight)})`
          : '1 str.'
        : weightMode === 'pair'
          ? '1 szt.'
          : 'kg';

    return (
      <View
        key={ex.id}
        style={[
          inGroup ? styles.groupLogEx : styles.singleLogCard,
          !inGroup && {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.logExHeader}>
          <Pressable
            onPress={() => onOpenExerciseDetail(workout.id, ex)}
            style={styles.logExTitleTap}
          >
            {ex.code ? (
              <View
                style={[
                  styles.codePill,
                  { backgroundColor: theme.surface2, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.codeText, { color: theme.textSecondary }]}>
                  {ex.code}
                </Text>
              </View>
            ) : null}
            <View style={styles.logExTextCol}>
              <Text style={[styles.exName, { color: theme.text }]} numberOfLines={2}>
                {ex.name}
              </Text>
              <Text style={[styles.exScheme, { color: theme.textMuted }]}>
                {formatPolishSets(ex.setsLabel || ex.setsCount)} · {ex.repRange || '—'}
              </Text>
            </View>
          </Pressable>
          {ex.restSeconds > 0 ? renderRestChip(ex.restSeconds, ex.name, true) : null}
        </View>

        <View style={styles.setsList}>
          {sets.map((s, idx) => (
            <View key={idx} style={styles.setRow}>
              <Text style={[styles.setIdx, { color: theme.textMuted }]}>#{idx + 1}</Text>

              {ex.trackWeight ? (
                <TextInput
                  value={s.weight === null || s.weight === undefined ? '' : String(s.weight).replace('.', ',')}
                  onChangeText={(txt) =>
                    onUpdateDraftSet(workout.id, ex, idx, { weight: txt })
                  }
                  keyboardType="decimal-pad"
                  placeholder={weightPlaceholder}
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.setInput,
                    styles.weightInput,
                    {
                      backgroundColor: theme.surface2,
                      borderColor: theme.borderStrong,
                      color: theme.text,
                    },
                  ]}
                />
              ) : null}

              <TextInput
                value={s.reps}
                onChangeText={(txt) =>
                  onUpdateDraftSet(workout.id, ex, idx, { reps: txt })
                }
                placeholder={ex.repRange || 'powt.'}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.setInput,
                  styles.repsInput,
                  {
                    backgroundColor: theme.surface2,
                    borderColor: theme.borderStrong,
                    color: theme.text,
                  },
                ]}
              />

              <Pressable
                onPress={() => {
                  const nextDone = !s.done;
                  onUpdateDraftSet(workout.id, ex, idx, { done: nextDone });
                  if (nextDone && settings.autoStartTimer && ex.restSeconds > 0) {
                    onStartRest(ex.restSeconds, ex.name);
                  }
                }}
                style={[
                  styles.doneBtn,
                  {
                    backgroundColor: s.done ? theme.doneSoft : theme.surface2,
                    borderColor: s.done ? theme.doneBorder : theme.borderStrong,
                  },
                ]}
              >
                <Ionicons
                  name={s.done ? 'checkmark' : 'checkmark-outline'}
                  size={18}
                  color={s.done ? theme.done : theme.textMuted}
                />
              </Pressable>

              {sets.length > 1 ? (
                <Pressable
                  onPress={() => onRemoveDraftSet(workout.id, ex, idx)}
                  hitSlop={6}
                  style={styles.removeSetBtn}
                >
                  <Ionicons name="trash-outline" size={16} color={theme.textMuted} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        <View style={styles.logExFooter}>
          <Pressable
            onPress={() => onAddDraftSet(workout.id, ex)}
            style={({ pressed }) => [
              styles.addSetBtn,
              { backgroundColor: theme.surface2, borderColor: theme.border },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="add" size={15} color={theme.textSecondary} />
            <Text style={[styles.addSetText, { color: theme.textSecondary }]}>
              Dodaj serię
            </Text>
          </Pressable>

          <TextInput
            value={draftEx.note}
            onChangeText={(txt) => onUpdateDraftExerciseNote(workout.id, ex, txt)}
            placeholder="Notatka do ćwiczenia..."
            placeholderTextColor={theme.textMuted}
            style={[
              styles.noteInput,
              {
                backgroundColor: theme.surface2,
                borderColor: theme.border,
                color: theme.text,
              },
            ]}
          />
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Workout day selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayTabs}
      >
        {plan.workouts.map((w) => {
          const active = w.id === workout.id;
          const lastIso = getLastWorkoutDate(history, w.id);
          const rel = lastIso ? formatRelativeDate(lastIso) : '';
          return (
            <Pressable
              key={w.id}
              onPress={() => onSelectWorkout(w.id)}
              style={({ pressed }) => [
                styles.dayTab,
                {
                  backgroundColor: active ? theme.accent : theme.surface,
                  borderColor: active ? theme.accent : theme.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.dayTabTitle,
                  { color: active ? theme.accentInk : theme.text },
                ]}
              >
                {w.name}
              </Text>
              {rel ? (
                <Text
                  style={[
                    styles.dayTabSub,
                    { color: active ? theme.accentInk : theme.textMuted },
                  ]}
                >
                  {rel}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Collapsible warmup note */}
      {plan.warmupNote?.trim() ? (
        <Pressable
          onPress={() => setWarmupExpanded((v) => !v)}
          style={[
            styles.warmupCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.warmupRow}>
            <Ionicons name="flame-outline" size={16} color={theme.accent} />
            <Text style={[styles.warmupTitle, { color: theme.textSecondary }]}>
              Rozgrzewka
            </Text>
            <Text
              style={[styles.warmupPreview, { color: theme.textMuted }]}
              numberOfLines={1}
            >
              {warmupExpanded ? '' : plan.warmupNote}
            </Text>
            <Ionicons
              name={warmupExpanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={theme.textMuted}
            />
          </View>
          {warmupExpanded ? (
            <Text style={[styles.warmupBody, { color: theme.textSecondary }]}>
              {plan.warmupNote}
            </Text>
          ) : null}
        </Pressable>
      ) : null}

      {/* Progress bar in Dziennik mode */}
      {isLogMode && workout.exercises.length > 0 ? (
        <View
          style={[
            styles.progressCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: theme.textSecondary }]}>
              Postęp serii
            </Text>
            <Text style={[styles.progressCount, { color: theme.accent }]}>
              {logStats.done} / {logStats.total}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surface2 }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor:
                    logStats.total > 0 && logStats.done === logStats.total
                      ? theme.done
                      : theme.accent,
                  width: `${
                    logStats.total > 0 ? (logStats.done / logStats.total) * 100 : 0
                  }%`,
                },
              ]}
            />
          </View>
        </View>
      ) : null}

      {/* Empty workout */}
      {workout.exercises.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Ionicons name="barbell-outline" size={32} color={theme.textMuted} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Ten trening jest pusty
          </Text>
          <Text style={[styles.emptyDesc, { color: theme.textMuted }]}>
            Dodaj ćwiczenia lub zaimportuj swój plik JSON w zakładce Plan.
          </Text>
          <Pressable
            onPress={onGoToPlan}
            style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.primaryBtnText, { color: theme.accentInk }]}>
              Otwórz Plan
            </Text>
          </Pressable>
        </View>
      ) : (
        sections.map((section, sIdx) => (
          <View key={`${section.name}-${sIdx}`} style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
                {section.name.toUpperCase()}
              </Text>
              {section.rir ? (
                <Text style={[styles.sectionRir, { color: theme.textMuted }]}>
                  {section.rir}
                </Text>
              ) : null}
            </View>

            {section.items.map((item) => {
              if (item.kind === 'single') {
                return isLogMode
                  ? renderLogExerciseCard(item.exercise, false)
                  : renderSimpleExerciseRow(item.exercise, false, true);
              }
              const groupLabel =
                item.groupType === 'superseria' ? 'SUPERSERIA' : 'OBWÓD';
              const sharedSets = item.exercises[0]?.setsLabel || item.exercises[0]?.setsCount;
              return (
                <View
                  key={item.groupId}
                  style={[
                    styles.groupCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.accentBorder,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.groupHeader,
                      {
                        backgroundColor: theme.accentSoft,
                        borderBottomColor: theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.groupTypeText, { color: theme.accent }]}>
                      {groupLabel}
                    </Text>
                    {sharedSets ? (
                      <Text style={[styles.groupSetsText, { color: theme.textSecondary }]}>
                        {formatPolishSets(sharedSets)}
                      </Text>
                    ) : null}
                  </View>

                  {item.exercises.map((ex, eIdx) =>
                    isLogMode
                      ? renderLogExerciseCard(ex, true)
                      : renderSimpleExerciseRow(
                          ex,
                          true,
                          eIdx === item.exercises.length - 1
                        )
                  )}

                  {item.groupRestSeconds > 0 || item.groupRestAfter ? (
                    <View
                      style={[
                        styles.groupFooter,
                        { borderTopColor: theme.border },
                      ]}
                    >
                      <Text
                        style={[styles.groupRestLabel, { color: theme.textMuted }]}
                        numberOfLines={1}
                      >
                        {item.groupRestAfter || 'Przerwa po serii'}
                      </Text>
                      {item.groupRestSeconds > 0
                        ? renderRestChip(
                            item.groupRestSeconds,
                            `${groupLabel === 'SUPERSERIA' ? 'Superseria' : 'Obwód'}`,
                            true
                          )
                        : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))
      )}

      {/* Session footer in Dziennik mode */}
      {isLogMode && workout.exercises.length > 0 ? (
        <View style={styles.sessionFooter}>
          <TextInput
            value={draft.note}
            onChangeText={(txt) => onUpdateDraftSessionNote(workout.id, txt)}
            placeholder="Notatka do całego treningu..."
            placeholderTextColor={theme.textMuted}
            multiline
            style={[
              styles.sessionNoteInput,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                color: theme.text,
              },
            ]}
          />
          <View style={styles.sessionBtnRow}>
            <Pressable
              onPress={handleConfirmClearDraft}
              style={({ pressed }) => [
                styles.secondaryBtn,
                { backgroundColor: theme.surface2, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
                Wyczyść szkic
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onFinishSession(workout)}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.done, flex: 1 },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="checkmark-done" size={18} color="#ffffff" />
              <Text style={[styles.primaryBtnText, { color: '#ffffff' }]}>
                Zapisz trening
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  dayTabs: {
    gap: 8,
    paddingBottom: 2,
  },
  dayTab: {
    minWidth: 96,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  dayTabTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  dayTabSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
    opacity: 0.85,
  },
  warmupCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  warmupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warmupTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  warmupPreview: {
    flex: 1,
    fontSize: 12,
  },
  warmupBody: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  progressCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressCount: {
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  sectionBlock: {
    gap: 8,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sectionRir: {
    fontSize: 11,
    fontWeight: '600',
  },
  singleCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  groupCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  groupTypeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  groupSetsText: {
    fontSize: 12,
    fontWeight: '700',
  },
  groupExRow: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  groupFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    gap: 8,
  },
  groupRestLabel: {
    fontSize: 12,
    flex: 1,
  },
  exLeftCol: {
    flex: 1,
    gap: 6,
  },
  exTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  codeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  exName: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  exMetaLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  exScheme: {
    fontSize: 13,
    fontWeight: '600',
  },
  weightBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  weightBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  restChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  restChipCompact: {
    paddingVertical: 2,
  },
  restChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chevron: {
    opacity: 0.65,
  },
  singleLogCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  groupLogEx: {
    padding: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(128,128,128,0.12)',
  },
  logExHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  logExTitleTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  logExTextCol: {
    flex: 1,
    gap: 2,
  },
  setsList: {
    gap: 7,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  setIdx: {
    width: 24,
    fontSize: 12,
    fontWeight: '700',
  },
  setInput: {
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: '700',
  },
  weightInput: {
    flex: 1.2,
  },
  repsInput: {
    flex: 1,
  },
  doneBtn: {
    width: 38,
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeSetBtn: {
    padding: 6,
  },
  logExFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addSetBtn: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addSetText: {
    fontSize: 12,
    fontWeight: '700',
  },
  noteInput: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
  },
  sessionFooter: {
    gap: 10,
    marginTop: 6,
  },
  sessionNoteInput: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  sessionBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
  },
});
