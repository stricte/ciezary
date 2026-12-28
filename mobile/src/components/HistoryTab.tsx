import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  formatFullDate,
  formatLastSetSummary,
  formatSetWeight,
  formatShortDate,
  getExerciseHistory,
  getSetTotalWeight,
  type PlanExercise,
  type TrainingPlan,
  type WorkoutSession,
} from '../../../shared';
import type { AppTheme } from '../theme';

interface HistoryTabProps {
  theme: AppTheme;
  plan: TrainingPlan;
  history: WorkoutSession[];
  onDeleteSession: (sessionId: string) => void;
}

export function HistoryTab({
  theme,
  plan,
  history,
  onDeleteSession,
}: HistoryTabProps) {
  const [subTab, setSubTab] = useState<'sessions' | 'progress'>('sessions');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const trackedExercises = useMemo(() => {
    const map = new Map<string, { exercise: PlanExercise; workoutName: string }>();
    for (const w of plan.workouts) {
      for (const ex of w.exercises) {
        if (!map.has(ex.id)) {
          map.set(ex.id, { exercise: ex, workoutName: w.name });
        }
      }
    }
    return Array.from(map.values());
  }, [plan]);

  const progressItems = useMemo(
    () =>
      trackedExercises
        .map((item) => ({
          ...item,
          entries: getExerciseHistory(history, item.exercise.id),
        }))
        .filter((item) => item.entries.length > 0),
    [trackedExercises, history]
  );

  const confirmDelete = (session: WorkoutSession) => {
    Alert.alert(
      'Usunąć wpis treningu?',
      `${session.workoutName} · ${formatFullDate(session.date)}`,
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: () => onDeleteSession(session.id),
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.segmentWrap,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Pressable
          onPress={() => setSubTab('sessions')}
          style={[
            styles.segmentBtn,
            subTab === 'sessions' && { backgroundColor: theme.accent },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              {
                color:
                  subTab === 'sessions' ? theme.accentInk : theme.textSecondary,
              },
            ]}
          >
            Treningi ({history.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSubTab('progress')}
          style={[
            styles.segmentBtn,
            subTab === 'progress' && { backgroundColor: theme.accent },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              {
                color:
                  subTab === 'progress' ? theme.accentInk : theme.textSecondary,
              },
            ]}
          >
            Postęp
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
      >
        {subTab === 'sessions' ? (
          history.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons name="time-outline" size={32} color={theme.textMuted} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                Brak zapisanych treningów
              </Text>
              <Text style={[styles.emptyDesc, { color: theme.textMuted }]}>
                Zapisz ciężar w widoku ćwiczenia lub zakończ sesję w trybie Dziennik,
                aby zobaczyć tutaj historię.
              </Text>
            </View>
          ) : (
            history.map((session) => {
              const expanded = expandedId === session.id;
              return (
                <View
                  key={session.id}
                  style={[
                    styles.card,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Pressable
                    onPress={() =>
                      setExpandedId(expanded ? null : session.id)
                    }
                    style={styles.cardHeader}
                  >
                    <View style={styles.cardTitleCol}>
                      <View style={styles.titleRow}>
                        <Text style={[styles.cardTitle, { color: theme.text }]}>
                          {session.workoutName}
                        </Text>
                        {session.quickMode ? (
                          <View
                            style={[
                              styles.badge,
                              {
                                backgroundColor: theme.surface2,
                                borderColor: theme.border,
                              },
                            ]}
                          >
                            <Text style={[styles.badgeText, { color: theme.textMuted }]}>
                              Ściąga
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={[styles.cardMeta, { color: theme.textMuted }]}>
                        {formatFullDate(session.date)}
                        {session.durationMinutes
                          ? ` · ${session.durationMinutes} min`
                          : ''}
                        {` · ${session.exercises.length} ćw.`}
                      </Text>
                    </View>
                    <Ionicons
                      name={expanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={theme.textMuted}
                    />
                  </Pressable>

                  {expanded ? (
                    <View
                      style={[
                        styles.cardBody,
                        { borderTopColor: theme.border },
                      ]}
                    >
                      {session.note ? (
                        <Text style={[styles.sessionNote, { color: theme.textSecondary }]}>
                          {session.note}
                        </Text>
                      ) : null}
                      {session.exercises.map((ex, idx) => (
                        <View key={`${ex.exerciseId}-${idx}`} style={styles.exLogRow}>
                          <Text
                            style={[styles.exLogName, { color: theme.text }]}
                            numberOfLines={1}
                          >
                            {ex.code ? `${ex.code} ` : ''}
                            {ex.name}
                          </Text>
                          <Text style={[styles.exLogSets, { color: theme.accent }]}>
                            {formatLastSetSummary(ex.sets, true) || '—'}
                          </Text>
                        </View>
                      ))}
                      <Pressable
                        onPress={() => confirmDelete(session)}
                        style={[
                          styles.deleteBtn,
                          {
                            backgroundColor: theme.dangerSoft,
                            borderColor: theme.dangerBorder,
                          },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={15} color={theme.danger} />
                        <Text style={[styles.deleteText, { color: theme.danger }]}>
                          Usuń wpis
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })
          )
        ) : progressItems.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Ionicons name="trending-up-outline" size={32} color={theme.textMuted} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              Brak zapisanych wyników
            </Text>
            <Text style={[styles.emptyDesc, { color: theme.textMuted }]}>
              Zapisz ciężar w widoku ćwiczenia lub zakończ trening, aby śledzić postęp i rekordy.
            </Text>
          </View>
        ) : (
          progressItems.map(({ exercise, workoutName, entries }) => {
            let bestTotal: number | null = null;
            let bestLabel = '';
            for (const entry of entries) {
              for (const s of entry.sets) {
                const t = getSetTotalWeight(s);
                if (t !== null && (bestTotal === null || t > bestTotal)) {
                  bestTotal = t;
                  bestLabel = formatSetWeight(s, { includeTotal: false });
                }
              }
            }
            const latest = entries[0];
            return (
              <View
                key={exercise.id}
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={styles.progressTop}>
                  <View style={styles.cardTitleCol}>
                    <Text style={[styles.cardTitle, { color: theme.text }]}>
                      {exercise.name}
                    </Text>
                    <Text style={[styles.cardMeta, { color: theme.textMuted }]}>
                      {workoutName} · {entries.length}{' '}
                      {entries.length === 1 ? 'wpis' : 'wpisów'}
                    </Text>
                  </View>
                  {exercise.trackWeight && bestLabel ? (
                    <View
                      style={[
                        styles.prBadge,
                        {
                          backgroundColor: theme.accentSoft,
                          borderColor: theme.accentBorder,
                        },
                      ]}
                    >
                      <Text style={[styles.prText, { color: theme.accent }]}>
                        Rekord: {bestLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={[styles.progressMeta, { borderTopColor: theme.border }]}>
                  <Text style={[styles.cardMeta, { color: theme.textSecondary }]}>
                    Ostatnio ({formatShortDate(latest.date)}):{' '}
                    {formatLastSetSummary(latest.sets, exercise.trackWeight) || '—'}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 4,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 14,
    gap: 10,
    paddingBottom: 28,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    gap: 10,
  },
  cardTitleCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardMeta: {
    fontSize: 12,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardBody: {
    borderTopWidth: 1,
    padding: 13,
    gap: 8,
  },
  sessionNote: {
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 2,
  },
  exLogRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  exLogName: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  exLogSets: {
    fontSize: 13,
    fontWeight: '700',
  },
  deleteBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    gap: 8,
  },
  prBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  prText: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressMeta: {
    borderTopWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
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
});
