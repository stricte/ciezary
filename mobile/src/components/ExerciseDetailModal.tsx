import { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  formatFullDate,
  formatPolishSets,
  formatSeconds,
  formatSetWeight,
  formatTotalPreviewText,
  formatWeight,
  getExerciseHistory,
  getExerciseWeightMeta,
  getLastExerciseLog,
  getQuickWeightLabel,
  getSetNumericWeight,
  getSetTotalWeight,
  parseNumber,
  round2,
  sanitizeExternalUrl,
  type AppSettings,
  type PlanExercise,
  type WeightMode,
  type WorkoutSession,
} from '../../../shared';
import type { AppTheme } from '../theme';

interface ExerciseDetailModalProps {
  theme: AppTheme;
  visible: boolean;
  workoutId: string;
  workoutName: string;
  exercise: PlanExercise | null;
  history: WorkoutSession[];
  settings: AppSettings;
  onClose: () => void;
  onStartRest: (seconds: number, label: string) => void;
  onUpdateWeightMeta: (
    workoutId: string,
    exerciseId: string,
    patch: { weightMode: WeightMode; barWeight: number }
  ) => void;
  onSaveQuickLog: (input: {
    workoutId: string;
    workoutName: string;
    exercise: PlanExercise;
    weight: number | null;
    repsText: string;
    note: string;
  }) => void;
  onEditInPlan: (workoutId: string, exercise: PlanExercise) => void;
}

const BAR_PRESETS = [20, 15, 10, 0] as const;

export function ExerciseDetailModal({
  theme,
  visible,
  workoutId,
  workoutName,
  exercise,
  history,
  settings,
  onClose,
  onStartRest,
  onUpdateWeightMeta,
  onSaveQuickLog,
  onEditInPlan,
}: ExerciseDetailModalProps) {
  const [weightText, setWeightText] = useState('');
  const [repsText, setRepsText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [weightMode, setWeightMode] = useState<WeightMode>('total');
  const [barWeightText, setBarWeightText] = useState('20');
  const [showModeOptions, setShowModeOptions] = useState(false);
  const [showRepsNote, setShowRepsNote] = useState(false);

  const lastLog = useMemo(
    () => (exercise ? getLastExerciseLog(history, exercise.id) : null),
    [history, exercise]
  );

  const exerciseHistory = useMemo(
    () => (exercise ? getExerciseHistory(history, exercise.id) : []),
    [history, exercise]
  );

  const prTotal = useMemo(() => {
    let best: number | null = null;
    for (const entry of exerciseHistory) {
      for (const s of entry.sets) {
        const t = getSetTotalWeight(s);
        if (t !== null && (best === null || t > best)) best = t;
      }
    }
    return best;
  }, [exerciseHistory]);

  useEffect(() => {
    if (!visible || !exercise) return;
    const meta = getExerciseWeightMeta(exercise);
    setWeightMode(meta.weightMode);
    setBarWeightText(String(meta.barWeight || 0).replace('.', ','));

    const initialW = lastLog?.sets?.find((s) => getSetNumericWeight(s) !== null);
    setWeightText(initialW ? formatWeight(getSetNumericWeight(initialW)) : '');
    setRepsText(
      lastLog?.sets
        ?.map((s) => s.reps)
        .filter(Boolean)
        .join(', ') ?? ''
    );
    setNoteText(lastLog?.note ?? '');
    setShowModeOptions(false);
    setShowRepsNote(false);
  }, [visible, exercise, lastLog]);

  if (!exercise) return null;

  const parsedBar = Math.max(0, round2(parseNumber(barWeightText) ?? 0));
  const totalPreview = formatTotalPreviewText(weightText, weightMode, parsedBar);
  const safeVideoUrl = sanitizeExternalUrl(exercise.videoUrl);

  const handleStepWeight = (direction: -1 | 1) => {
    const current = parseNumber(weightText) ?? 0;
    const step = settings.weightStep || 2.5;
    const next = Math.max(0, round2(current + direction * step));
    setWeightText(formatWeight(next));
  };

  const handleChangeMode = (nextMode: WeightMode) => {
    setWeightMode(nextMode);
    const nextBar = nextMode === 'barbell' ? (parsedBar > 0 ? parsedBar : 20) : 0;
    if (nextMode === 'barbell' && parsedBar === 0) {
      setBarWeightText('20');
    }
    onUpdateWeightMeta(workoutId, exercise.id, {
      weightMode: nextMode,
      barWeight: nextBar,
    });
  };

  const handleChangeBar = (val: string) => {
    setBarWeightText(val);
    const num = Math.max(0, round2(parseNumber(val) ?? 0));
    onUpdateWeightMeta(workoutId, exercise.id, {
      weightMode: 'barbell',
      barWeight: num,
    });
  };

  const handleSave = () => {
    const updatedEx: PlanExercise = {
      ...exercise,
      weightMode,
      barWeight: weightMode === 'barbell' ? parsedBar : 0,
    };
    onSaveQuickLog({
      workoutId,
      workoutName,
      exercise: updatedEx,
      weight: parseNumber(weightText),
      repsText,
      note: noteText,
    });
    onClose();
  };

  const handleOpenVideo = () => {
    if (safeVideoUrl) {
      Linking.openURL(safeVideoUrl).catch(() => {});
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderColor: theme.borderStrong },
          ]}
        >
          {/* Sheet handle & header */}
          <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerTitleCol}>
              <View style={styles.badgeRow}>
                {exercise.code ? (
                  <View
                    style={[
                      styles.codePill,
                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                    ]}
                  >
                    <Text style={[styles.codeText, { color: theme.accent }]}>
                      {exercise.code}
                    </Text>
                  </View>
                ) : null}
                <Text style={[styles.sectionText, { color: theme.textMuted }]}>
                  {exercise.section}
                </Text>
              </View>
              <Text style={[styles.title, { color: theme.text }]}>
                {exercise.name}
              </Text>
              <View style={styles.metaRow}>
                <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                  {formatPolishSets(exercise.setsLabel || exercise.setsCount)} · {exercise.repRange || '—'}
                </Text>
                {exercise.restSeconds > 0 ? (
                  <Pressable
                    onPress={() => {
                      onStartRest(exercise.restSeconds, exercise.name);
                      onClose();
                    }}
                    style={[
                      styles.restBtn,
                      { backgroundColor: theme.surface2, borderColor: theme.border },
                    ]}
                  >
                    <Ionicons name="timer-outline" size={13} color={theme.accent} />
                    <Text style={[styles.restBtnText, { color: theme.textSecondary }]}>
                      {formatSeconds(exercise.restSeconds)}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: theme.surface2, borderColor: theme.border },
              ]}
            >
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Inline quick-weight editor */}
            {exercise.trackWeight ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface2, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  {getQuickWeightLabel(weightMode, parsedBar)}
                </Text>

                <View style={styles.stepperRow}>
                  <Pressable
                    onPress={() => handleStepWeight(-1)}
                    style={[
                      styles.stepBtn,
                      { backgroundColor: theme.surface3, borderColor: theme.borderStrong },
                    ]}
                  >
                    <Text style={[styles.stepBtnText, { color: theme.text }]}>−</Text>
                  </Pressable>

                  <View style={styles.weightInputWrap}>
                    <TextInput
                      value={weightText}
                      onChangeText={setWeightText}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.weightInput,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.accentBorder,
                          color: theme.text,
                        },
                      ]}
                    />
                    <Text style={[styles.unitText, { color: theme.textMuted }]}>kg</Text>
                  </View>

                  <Pressable
                    onPress={() => handleStepWeight(1)}
                    style={[
                      styles.stepBtn,
                      { backgroundColor: theme.surface3, borderColor: theme.borderStrong },
                    ]}
                  >
                    <Text style={[styles.stepBtnText, { color: theme.text }]}>+</Text>
                  </Pressable>
                </View>

                {totalPreview ? (
                  <Text style={[styles.totalPreview, { color: theme.accent }]}>
                    {totalPreview}
                  </Text>
                ) : null}

                {/* Collapsible Tryb / gryf */}
                <Pressable
                  onPress={() => setShowModeOptions((v) => !v)}
                  style={styles.toggleRow}
                >
                  <Ionicons name="options-outline" size={15} color={theme.textMuted} />
                  <Text style={[styles.toggleText, { color: theme.textSecondary }]}>
                    Tryb / gryf ({weightMode === 'total' ? 'Łączny' : weightMode === 'pair' ? '×2' : `Sztanga ${formatWeight(parsedBar)} kg`})
                  </Text>
                  <Ionicons
                    name={showModeOptions ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color={theme.textMuted}
                  />
                </Pressable>

                {showModeOptions ? (
                  <View style={styles.subPanel}>
                    <View style={styles.segmentRow}>
                      {([
                        ['total', 'Łączny'],
                        ['pair', '×2'],
                        ['barbell', 'Sztanga'],
                      ] as const).map(([m, label]) => {
                        const active = weightMode === m;
                        return (
                          <Pressable
                            key={m}
                            onPress={() => handleChangeMode(m)}
                            style={[
                              styles.segmentBtn,
                              {
                                backgroundColor: active ? theme.accent : theme.surface,
                                borderColor: active ? theme.accent : theme.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.segmentText,
                                { color: active ? theme.accentInk : theme.textSecondary },
                              ]}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {weightMode === 'barbell' ? (
                      <View style={styles.barPresetRow}>
                        {BAR_PRESETS.map((preset) => {
                          const active = parsedBar === preset;
                          return (
                            <Pressable
                              key={preset}
                              onPress={() => handleChangeBar(String(preset))}
                              style={[
                                styles.presetChip,
                                {
                                  backgroundColor: active ? theme.accentSoft : theme.surface,
                                  borderColor: active ? theme.accentBorder : theme.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.presetText,
                                  { color: active ? theme.accent : theme.textSecondary },
                                ]}
                              >
                                {preset} kg
                              </Text>
                            </Pressable>
                          );
                        })}
                        <TextInput
                          value={barWeightText}
                          onChangeText={handleChangeBar}
                          keyboardType="decimal-pad"
                          placeholder="kg"
                          placeholderTextColor={theme.textMuted}
                          style={[
                            styles.barInput,
                            {
                              backgroundColor: theme.surface,
                              borderColor: theme.borderStrong,
                              color: theme.text,
                            },
                          ]}
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Collapsible reps & note */}
            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface2, borderColor: theme.border },
              ]}
            >
              <Pressable
                onPress={() => setShowRepsNote((v) => !v)}
                style={styles.toggleRowNoPad}
              >
                <Ionicons name="create-outline" size={15} color={theme.textMuted} />
                <Text style={[styles.toggleText, { color: theme.textSecondary }]}>
                  Powtórzenia i notatka
                </Text>
                <Ionicons
                  name={showRepsNote ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={theme.textMuted}
                />
              </Pressable>

              {showRepsNote ? (
                <View style={styles.subPanel}>
                  <TextInput
                    value={repsText}
                    onChangeText={setRepsText}
                    placeholder="np. 8, 8, 7 (rozdziel przecinkiem)"
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.borderStrong,
                        color: theme.text,
                      },
                    ]}
                  />
                  <TextInput
                    value={noteText}
                    onChangeText={setNoteText}
                    placeholder="Własna notatka (np. zapas, tempo)..."
                    placeholderTextColor={theme.textMuted}
                    multiline
                    style={[
                      styles.textInput,
                      styles.noteArea,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.borderStrong,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>

            {/* Technical cues */}
            {exercise.notes?.trim() ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface2, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Uwagi techniczne
                </Text>
                <Text style={[styles.cuesText, { color: theme.text }]}>
                  {exercise.notes}
                </Text>
              </View>
            ) : null}

            {/* Technique video link */}
            {safeVideoUrl ? (
              <Pressable
                onPress={handleOpenVideo}
                style={[
                  styles.videoBtn,
                  { backgroundColor: theme.surface2, borderColor: theme.borderStrong },
                ]}
              >
                <Ionicons name="play-circle-outline" size={20} color={theme.accent} />
                <Text style={[styles.videoBtnText, { color: theme.text }]}>
                  Otwórz wideo z techniką
                </Text>
                <Ionicons name="open-outline" size={16} color={theme.textMuted} />
              </Pressable>
            ) : null}

            {/* Recent history */}
            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface2, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Ostatnie wpisy ({Math.min(5, exerciseHistory.length)})
              </Text>
              {exerciseHistory.length === 0 ? (
                <Text style={[styles.emptyHistoryText, { color: theme.textMuted }]}>
                  Brak zapisanych wyników dla tego ćwiczenia.
                </Text>
              ) : (
                exerciseHistory.slice(0, 5).map((entry) => {
                  const maxTotal = entry.sets.reduce<number | null>((acc, s) => {
                    const t = getSetTotalWeight(s);
                    if (t === null) return acc;
                    return acc === null || t > acc ? t : acc;
                  }, null);
                  const isPr =
                    exercise.trackWeight && prTotal !== null && maxTotal === prTotal;
                  return (
                    <View
                      key={entry.sessionId}
                      style={[
                        styles.histRow,
                        { borderTopColor: theme.border },
                      ]}
                    >
                      <View style={styles.histLeft}>
                        <Text style={[styles.histDate, { color: theme.textMuted }]}>
                          {formatFullDate(entry.date)}
                        </Text>
                        <Text style={[styles.histSets, { color: theme.text }]}>
                          {entry.sets
                            .map((s) => {
                              const w = exercise.trackWeight
                                ? formatSetWeight(s, { includeTotal: false })
                                : '';
                              if (w && s.reps) return `${w}×${s.reps}`;
                              return w || s.reps || '—';
                            })
                            .join(', ')}
                        </Text>
                        {entry.note ? (
                          <Text style={[styles.histNote, { color: theme.textMuted }]}>
                            {entry.note}
                          </Text>
                        ) : null}
                      </View>
                      {isPr ? (
                        <View
                          style={[
                            styles.prBadge,
                            { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                          ]}
                        >
                          <Text style={[styles.prText, { color: theme.accent }]}>
                            Rekord
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>

          {/* Footer actions */}
          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Pressable
              onPress={() => {
                onClose();
                onEditInPlan(workoutId, exercise);
              }}
              style={[
                styles.secondaryBtn,
                { backgroundColor: theme.surface2, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
                Edytuj w planie
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.accentInk }]}>
                Zapisz
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'flex-end',
  },
  backdropTap: {
    flex: 1,
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingBottom: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTitleCol: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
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
  sectionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  restBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  restBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: 16,
    gap: 12,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 52,
    height: 52,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 26,
    fontWeight: '700',
  },
  weightInputWrap: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  weightInput: {
    height: 52,
    borderRadius: 13,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingRight: 40,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  unitText: {
    position: 'absolute',
    right: 14,
    fontSize: 14,
    fontWeight: '700',
  },
  totalPreview: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 4,
  },
  toggleRowNoPad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggleText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  subPanel: {
    gap: 9,
    paddingTop: 4,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  barPresetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
  },
  barInput: {
    width: 66,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  textInput: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  noteArea: {
    minHeight: 62,
    paddingVertical: 9,
    textAlignVertical: 'top',
  },
  cuesText: {
    fontSize: 14,
    lineHeight: 20,
  },
  videoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  videoBtnText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyHistoryText: {
    fontSize: 13,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  histLeft: {
    flex: 1,
    gap: 2,
  },
  histDate: {
    fontSize: 11,
    fontWeight: '600',
  },
  histSets: {
    fontSize: 14,
    fontWeight: '700',
  },
  histNote: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  prBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  prText: {
    fontSize: 11,
    fontWeight: '800',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
