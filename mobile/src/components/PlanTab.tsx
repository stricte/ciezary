import { useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  buildExportPayload,
  MAX_IMPORT_FILE_BYTES,
  parseAndValidateImportJson,
  type AppSettings,
  type ImportResult,
  type PlanExercise,
  type TrainingPlan,
  type WorkoutSession,
} from '../../../shared';
import {
  APP_DISPLAY_NAME,
  APP_PACKAGE_ID,
  APP_VERSION,
  PRIVACY_POLICY_URL,
} from '../lib/config';
import type { AppTheme } from '../theme';

interface PlanTabProps {
  theme: AppTheme;
  plan: TrainingPlan;
  history: WorkoutSession[];
  settings: AppSettings;
  activeWorkoutId: string;
  onSelectWorkout: (workoutId: string) => void;
  onAddWorkout: (name: string) => void;
  onRenameWorkout: (workoutId: string, name: string) => void;
  onDeleteWorkout: (workoutId: string) => void;
  onUpdateWarmupNote: (note: string) => void;
  onAddExercise: (workoutId: string) => void;
  onEditExercise: (workoutId: string, exercise: PlanExercise) => void;
  onMoveExercise: (workoutId: string, index: number, dir: -1 | 1) => void;
  onDeleteExercise: (workoutId: string, exerciseId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportResult: (result: ImportResult) => Promise<void>;
  onResetPlanToDefault: () => Promise<void>;
  onClearPlanToEmpty: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const WEIGHT_STEPS = [1.25, 2.5, 5] as const;

export function PlanTab({
  theme,
  plan,
  history,
  settings,
  activeWorkoutId,
  onSelectWorkout,
  onAddWorkout,
  onRenameWorkout,
  onDeleteWorkout,
  onUpdateWarmupNote,
  onAddExercise,
  onEditExercise,
  onMoveExercise,
  onDeleteExercise,
  onUpdateSettings,
  onImportResult,
  onResetPlanToDefault,
  onClearPlanToEmpty,
  onNotify,
}: PlanTabProps) {
  const [newDayName, setNewDayName] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const workout =
    plan.workouts.find((w) => w.id === activeWorkoutId) ?? plan.workouts[0];

  const handleExportJson = async () => {
    setIsBusy(true);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const { filename, json } = buildExportPayload({ plan, history, settings });
      const targetFile = new File(Paths.cache, filename);
      targetFile.create({ overwrite: true });
      const [, canShare] = await Promise.all([
        targetFile.write(json),
        Sharing.isAvailableAsync(),
      ]);
      if (!canShare) {
        onNotify('Udostępnianie plików jest niedostępne na tym urządzeniu.', true);
        return;
      }
      await Sharing.shareAsync(targetFile.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Eksportuj kopię Ciężary (JSON)',
        UTI: 'public.json',
      });
      onNotify('Przygotowano plik JSON z kopią zapasową.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Nie udało się wyeksportować pliku.',
        true
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleImportJson = async () => {
    setIsBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const file = new File(asset.uri);
      const size = typeof asset.size === 'number' ? asset.size : file.size;
      if (typeof size === 'number' && size > MAX_IMPORT_FILE_BYTES) {
        onNotify('Plik jest zbyt duży (maks. 5 MB).', true);
        return;
      }
      const raw = await file.text();
      const parsed = parseAndValidateImportJson(raw, { history, settings });
      await onImportResult(parsed);
      onNotify(
        parsed.mode === 'full'
          ? 'Zaimportowano pełną kopię zapasową.'
          : 'Zaimportowano plan treningowy (historia zachowana).'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Nie udało się zaimportować pliku JSON.',
        true
      );
    } finally {
      setIsBusy(false);
    }
  };

  const confirmResetDefault = () => {
    Alert.alert(
      'Przywrócić plan przykładowy?',
      'Obecny plan zostanie zastąpiony domyślnym szablonem A/B/C. Historia treningów zostanie zachowana.',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Przywróć',
          onPress: () => {
            void onResetPlanToDefault();
          },
        },
      ]
    );
  };

  const confirmClearEmpty = () => {
    Alert.alert(
      'Wyczyścić plan do pustego?',
      'Wszystkie ćwiczenia w planie zostaną usunięte (historia treningów pozostanie).',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Wyczyść',
          style: 'destructive',
          onPress: () => {
            void onClearPlanToEmpty();
          },
        },
      ]
    );
  };

  const confirmDeleteWorkout = () => {
    if (!workout || plan.workouts.length <= 1) return;
    Alert.alert(
      `Usunąć „${workout.name}”?`,
      'Ćwiczenia z tego dnia treningowego zostaną usunięte z planu.',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: () => onDeleteWorkout(workout.id),
        },
      ]
    );
  };

  const confirmDeleteExercise = (ex: PlanExercise) => {
    if (!workout) return;
    Alert.alert('Usunąć ćwiczenie?', ex.name, [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń',
        style: 'destructive',
        onPress: () => onDeleteExercise(workout.id, ex.id),
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Workout days management */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Dni treningowe
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayRow}
        >
          {plan.workouts.map((w) => {
            const active = workout?.id === w.id;
            return (
              <Pressable
                key={w.id}
                onPress={() => onSelectWorkout(w.id)}
                style={[
                  styles.dayChip,
                  {
                    backgroundColor: active ? theme.accent : theme.surface2,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayChipText,
                    { color: active ? theme.accentInk : theme.textSecondary },
                  ]}
                >
                  {w.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.inlineRow}>
          <TextInput
            value={newDayName}
            onChangeText={setNewDayName}
            placeholder="Nazwa nowego dnia (np. Trening D)"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                flex: 1,
                backgroundColor: theme.surface2,
                borderColor: theme.borderStrong,
                color: theme.text,
              },
            ]}
          />
          <Pressable
            onPress={() => {
              const trimmed = newDayName.trim();
              if (!trimmed) return;
              onAddWorkout(trimmed);
              setNewDayName('');
            }}
            style={[styles.smallPrimaryBtn, { backgroundColor: theme.accent }]}
          >
            <Ionicons name="add" size={20} color={theme.accentInk} />
          </Pressable>
        </View>

        {workout ? (
          <View style={styles.inlineRow}>
            <TextInput
              value={workout.name}
              onChangeText={(txt) => onRenameWorkout(workout.id, txt)}
              placeholder="Nazwa dnia"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: theme.surface2,
                  borderColor: theme.borderStrong,
                  color: theme.text,
                },
              ]}
            />
            {plan.workouts.length > 1 ? (
              <Pressable
                onPress={confirmDeleteWorkout}
                style={[
                  styles.smallDangerBtn,
                  {
                    backgroundColor: theme.dangerSoft,
                    borderColor: theme.dangerBorder,
                  },
                ]}
              >
                <Ionicons name="trash-outline" size={18} color={theme.danger} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Exercises list for selected workout */}
      {workout ? (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Ćwiczenia — {workout.name}
            </Text>
            <Pressable
              onPress={() => onAddExercise(workout.id)}
              style={[
                styles.addBtn,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="add" size={16} color={theme.accent} />
              <Text style={[styles.addBtnText, { color: theme.accent }]}>
                Dodaj
              </Text>
            </Pressable>
          </View>

          {workout.exercises.length === 0 ? (
            <Text style={[styles.mutedText, { color: theme.textMuted }]}>
              Brak ćwiczeń w tym dniu.
            </Text>
          ) : (
            workout.exercises.map((ex, idx) => (
              <View
                key={ex.id}
                style={[
                  styles.exRow,
                  { borderTopColor: theme.border },
                ]}
              >
                <Pressable
                  onPress={() => onEditExercise(workout.id, ex)}
                  style={styles.exTap}
                >
                  <Text style={[styles.exName, { color: theme.text }]} numberOfLines={1}>
                    {ex.code ? `${ex.code} · ` : ''}
                    {ex.name}
                  </Text>
                  <Text style={[styles.exMeta, { color: theme.textMuted }]}>
                    {ex.setsLabel || ex.setsCount} × {ex.repRange || '—'} · {ex.section}
                  </Text>
                </Pressable>
                <View style={styles.exActions}>
                  <Pressable
                    onPress={() => onMoveExercise(workout.id, idx, -1)}
                    disabled={idx === 0}
                    style={{ opacity: idx === 0 ? 0.3 : 1, padding: 5 }}
                  >
                    <Ionicons name="arrow-up" size={17} color={theme.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => onMoveExercise(workout.id, idx, 1)}
                    disabled={idx === workout.exercises.length - 1}
                    style={{
                      opacity: idx === workout.exercises.length - 1 ? 0.3 : 1,
                      padding: 5,
                    }}
                  >
                    <Ionicons name="arrow-down" size={17} color={theme.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDeleteExercise(ex)}
                    style={{ padding: 5 }}
                  >
                    <Ionicons name="trash-outline" size={17} color={theme.danger} />
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      ) : null}

      {/* Warmup note */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Notatka o rozgrzewce
        </Text>
        <TextInput
          value={plan.warmupNote}
          onChangeText={onUpdateWarmupNote}
          placeholder="np. 5–7 min bieżnia / orbitrek"
          placeholderTextColor={theme.textMuted}
          multiline
          style={[
            styles.input,
            styles.textarea,
            {
              backgroundColor: theme.surface2,
              borderColor: theme.borderStrong,
              color: theme.text,
            },
          ]}
        />
      </View>

      {/* Settings */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Ustawienia
        </Text>

        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: theme.textSecondary }]}>
            Domyślny widok
          </Text>
          <View style={styles.segmentSmall}>
            {([
              ['simple', 'Ściąga'],
              ['log', 'Dziennik'],
            ] as const).map(([mode, label]) => {
              const active = settings.viewMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => onUpdateSettings({ viewMode: mode })}
                  style={[
                    styles.segChip,
                    {
                      backgroundColor: active ? theme.accent : theme.surface2,
                      borderColor: active ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segChipText,
                      { color: active ? theme.accentInk : theme.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: theme.textSecondary }]}>
            Krok zmiany ciężaru
          </Text>
          <View style={styles.segmentSmall}>
            {WEIGHT_STEPS.map((step) => {
              const active = settings.weightStep === step;
              return (
                <Pressable
                  key={step}
                  onPress={() => onUpdateSettings({ weightStep: step })}
                  style={[
                    styles.segChip,
                    {
                      backgroundColor: active ? theme.accent : theme.surface2,
                      borderColor: active ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segChipText,
                      { color: active ? theme.accentInk : theme.textSecondary },
                    ]}
                  >
                    {String(step).replace('.', ',')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={[styles.settingLabel, { color: theme.textSecondary }]}>
            Auto-start przerwy (tryb Dziennik)
          </Text>
          <Switch
            value={settings.autoStartTimer}
            onValueChange={(v) => onUpdateSettings({ autoStartTimer: v })}
            trackColor={{ false: theme.surface3, true: theme.accent }}
            thumbColor="#ffffff"
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={[styles.settingLabel, { color: theme.textSecondary }]}>
            Wibracja po zakończeniu przerwy
          </Text>
          <Switch
            value={settings.soundEnabled}
            onValueChange={(v) => onUpdateSettings({ soundEnabled: v })}
            trackColor={{ false: theme.surface3, true: theme.accent }}
            thumbColor="#ffffff"
          />
        </View>
      </View>

      {/* Backup / JSON import-export */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Kopia zapasowa i import (JSON)
        </Text>
        <Text style={[styles.mutedText, { color: theme.textMuted }]}>
          Format w 100% kompatybilny z wersją przeglądarkową. Dane przechowywane są
          wyłącznie lokalnie w pamięci telefonu (SQLite).
        </Text>

        <Pressable
          onPress={handleExportJson}
          disabled={isBusy}
          style={[
            styles.fullBtn,
            { backgroundColor: theme.accent, opacity: isBusy ? 0.6 : 1 },
          ]}
        >
          <Ionicons name="share-outline" size={18} color={theme.accentInk} />
          <Text style={[styles.fullBtnText, { color: theme.accentInk }]}>
            Eksportuj kopię JSON
          </Text>
        </Pressable>

        <Pressable
          onPress={handleImportJson}
          disabled={isBusy}
          style={[
            styles.fullBtn,
            {
              backgroundColor: theme.surface2,
              borderColor: theme.borderStrong,
              borderWidth: 1,
              opacity: isBusy ? 0.6 : 1,
            },
          ]}
        >
          <Ionicons name="download-outline" size={18} color={theme.text} />
          <Text style={[styles.fullBtnText, { color: theme.text }]}>
            Importuj plan lub kopię JSON
          </Text>
        </Pressable>

        <View style={styles.inlineRow}>
          <Pressable
            onPress={confirmResetDefault}
            style={[
              styles.halfBtn,
              { backgroundColor: theme.surface2, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.halfBtnText, { color: theme.textSecondary }]}>
              Przywróć przykładowy
            </Text>
          </Pressable>
          <Pressable
            onPress={confirmClearEmpty}
            style={[
              styles.halfBtn,
              {
                backgroundColor: theme.dangerSoft,
                borderColor: theme.dangerBorder,
              },
            ]}
          >
            <Text style={[styles.halfBtnText, { color: theme.danger }]}>
              Wyczyść do pustego
            </Text>
          </Pressable>
        </View>
      </View>

      {/* About & Privacy */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          O aplikacji
        </Text>
        <Text style={[styles.mutedText, { color: theme.textMuted }]}>
          {APP_DISPLAY_NAME} v{APP_VERSION} ({APP_PACKAGE_ID}){'\n'}
          Brak konta, brak reklam, brak śledzenia. Wszystko działa offline.
        </Text>
        <Pressable
          onPress={() => {
            Linking.openURL(PRIVACY_POLICY_URL).catch(() => {
              onNotify('Nie udało się otworzyć polityki prywatności.', true);
            });
          }}
          style={[
            styles.privacyLink,
            { backgroundColor: theme.surface2, borderColor: theme.border },
          ]}
        >
          <Ionicons name="shield-checkmark-outline" size={18} color={theme.accent} />
          <Text style={[styles.privacyLinkText, { color: theme.text }]}>
            Polityka prywatności
          </Text>
          <Ionicons name="open-outline" size={15} color={theme.textMuted} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 32,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 19,
  },
  dayRow: {
    gap: 7,
  },
  dayChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  dayChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textarea: {
    minHeight: 64,
    paddingVertical: 9,
    textAlignVertical: 'top',
  },
  smallPrimaryBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallDangerBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 9,
    gap: 8,
  },
  exTap: {
    flex: 1,
    gap: 2,
  },
  exName: {
    fontSize: 14,
    fontWeight: '700',
  },
  exMeta: {
    fontSize: 12,
  },
  exActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  settingLabel: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  segmentSmall: {
    flexDirection: 'row',
    gap: 5,
  },
  segChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  segChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fullBtn: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  halfBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  halfBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  privacyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  privacyLinkText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
});
