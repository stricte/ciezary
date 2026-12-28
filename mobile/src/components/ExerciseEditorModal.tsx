import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  generateId,
  parseNumber,
  round2,
  STANDARD_SECTIONS,
  type GroupType,
  type PlanExercise,
  type WeightMode,
} from '../../../shared';
import type { AppTheme } from '../theme';

interface ExerciseEditorModalProps {
  theme: AppTheme;
  visible: boolean;
  existing: PlanExercise | null;
  onClose: () => void;
  onSave: (exercise: PlanExercise) => void;
}

export function ExerciseEditorModal({
  theme,
  visible,
  existing,
  onClose,
  onSave,
}: ExerciseEditorModalProps) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [section, setSection] = useState(STANDARD_SECTIONS[3]);
  const [sectionRir, setSectionRir] = useState('');
  const [setsLabel, setSetsLabel] = useState('3');
  const [repRange, setRepRange] = useState('8–12');
  const [restSeconds, setRestSeconds] = useState('90');
  const [restText, setRestText] = useState('');
  const [notes, setNotes] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [trackWeight, setTrackWeight] = useState(true);
  const [weightMode, setWeightMode] = useState<WeightMode>('total');
  const [barWeight, setBarWeight] = useState('20');
  const [groupId, setGroupId] = useState('');
  const [groupType, setGroupType] = useState<GroupType>('obwod');
  const [groupRestSeconds, setGroupRestSeconds] = useState('60');

  useEffect(() => {
    if (!visible) return;
    if (existing) {
      setCode(existing.code || '');
      setName(existing.name || '');
      setSection(existing.section || STANDARD_SECTIONS[3]);
      setSectionRir(existing.sectionRir || '');
      setSetsLabel(existing.setsLabel || String(existing.setsCount || 3));
      setRepRange(existing.repRange || '');
      setRestSeconds(String(existing.restSeconds || 0));
      setRestText(existing.restText || '');
      setNotes(existing.notes || '');
      setVideoUrl(existing.videoUrl || '');
      setTrackWeight(existing.trackWeight !== false);
      setWeightMode(existing.weightMode || 'total');
      setBarWeight(String(existing.barWeight || 20));
      setGroupId(existing.groupId || '');
      setGroupType(existing.groupType === 'superseria' ? 'superseria' : 'obwod');
      setGroupRestSeconds(String(existing.groupRestSeconds || 60));
    } else {
      setCode('');
      setName('');
      setSection(STANDARD_SECTIONS[3]);
      setSectionRir('');
      setSetsLabel('3');
      setRepRange('8–12');
      setRestSeconds('90');
      setRestText('przerwa 1,5 min');
      setNotes('');
      setVideoUrl('');
      setTrackWeight(true);
      setWeightMode('total');
      setBarWeight('20');
      setGroupId('');
      setGroupType('obwod');
      setGroupRestSeconds('60');
    }
  }, [visible, existing]);

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const nums = setsLabel.match(/\d+/g);
    const setsCount = nums ? Math.max(1, Number(nums[nums.length - 1])) : 3;
    const cleanGroupId = groupId.trim() || null;
    const parsedRest = Math.max(0, Math.round(Number(restSeconds) || 0));
    const parsedGroupRest = cleanGroupId
      ? Math.max(0, Math.round(Number(groupRestSeconds) || 0))
      : 0;
    const parsedBar =
      weightMode === 'barbell'
        ? Math.max(0, round2(parseNumber(barWeight) ?? 0))
        : 0;

    onSave({
      id: existing?.id ?? generateId('ex'),
      code: code.trim(),
      name: cleanName,
      section: section.trim() || 'Ćwiczenia',
      sectionRir: sectionRir.trim(),
      groupId: cleanGroupId,
      groupType: cleanGroupId ? groupType : null,
      groupRestAfter: cleanGroupId && parsedGroupRest > 0
        ? `przerwa ${Math.round(parsedGroupRest / 60 * 10) / 10} min`
        : existing?.groupRestAfter ?? null,
      groupRestSeconds: parsedGroupRest,
      setsCount,
      setsLabel: setsLabel.trim() || String(setsCount),
      repRange: repRange.trim(),
      restText: restText.trim(),
      restSeconds: parsedRest,
      notes: notes.trim(),
      videoUrl: videoUrl.trim(),
      trackWeight,
      weightMode: trackWeight ? weightMode : 'total',
      barWeight: trackWeight ? parsedBar : 0,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderColor: theme.borderStrong },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text style={[styles.title, { color: theme.text }]}>
              {existing ? 'Edytuj ćwiczenie' : 'Nowe ćwiczenie'}
            </Text>
            <Pressable
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: theme.surface2, borderColor: theme.border },
              ]}
            >
              <Ionicons name="close" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.row}>
              <View style={{ width: 82 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>Kod</Text>
                <TextInput
                  value={code}
                  onChangeText={setCode}
                  placeholder="np. 1A"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surface2,
                      borderColor: theme.borderStrong,
                      color: theme.text,
                    },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>Nazwa *</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="np. Przysiad ze sztangą"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surface2,
                      borderColor: theme.borderStrong,
                      color: theme.text,
                    },
                  ]}
                />
              </View>
            </View>

            <Text style={[styles.label, { color: theme.textMuted }]}>Sekcja</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {STANDARD_SECTIONS.map((s) => {
                const active = section === s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => setSection(s)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.surface2,
                        borderColor: active ? theme.accentBorder : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? theme.accent : theme.textSecondary }]}>
                      {s}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>Serie</Text>
                <TextInput
                  value={setsLabel}
                  onChangeText={setSetsLabel}
                  placeholder="np. 3 lub 2-3"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>Powtórzenia</Text>
                <TextInput
                  value={repRange}
                  onChangeText={setRepRange}
                  placeholder="np. 5–9"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>Przerwa (s)</Text>
                <TextInput
                  value={restSeconds}
                  onChangeText={setRestSeconds}
                  keyboardType="number-pad"
                  placeholder="90"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
                  ]}
                />
              </View>
            </View>

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: theme.text }]}>
                Śledź ciężar (kg)
              </Text>
              <Switch
                value={trackWeight}
                onValueChange={setTrackWeight}
                trackColor={{ false: theme.surface3, true: theme.accent }}
                thumbColor="#ffffff"
              />
            </View>

            {trackWeight ? (
              <>
                <View style={styles.row}>
                  {([
                    ['total', 'Łączny'],
                    ['pair', '×2'],
                    ['barbell', 'Sztanga'],
                  ] as const).map(([m, label]) => {
                    const active = weightMode === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setWeightMode(m)}
                        style={[
                          styles.segmentBtn,
                          {
                            backgroundColor: active ? theme.accent : theme.surface2,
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
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: theme.textMuted }]}>
                        Waga gryfu (kg)
                      </Text>
                      <TextInput
                        value={barWeight}
                        onChangeText={setBarWeight}
                        keyboardType="decimal-pad"
                        placeholder="20"
                        placeholderTextColor={theme.textMuted}
                        style={[
                          styles.input,
                          { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
                        ]}
                      />
                    </View>
                  </View>
                ) : null}
              </>
            ) : null}

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>
                  Grupa (opcjonalnie, np. a-g1)
                </Text>
                <TextInput
                  value={groupId}
                  onChangeText={setGroupId}
                  placeholder="puste = osobne"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
                  ]}
                />
              </View>
              {groupId.trim() ? (
                <View style={{ width: 96 }}>
                  <Text style={[styles.label, { color: theme.textMuted }]}>Przerwa gr.</Text>
                  <TextInput
                    value={groupRestSeconds}
                    onChangeText={setGroupRestSeconds}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
                    ]}
                  />
                </View>
              ) : null}
            </View>

            {groupId.trim() ? (
              <View style={styles.row}>
                {([
                  ['obwod', 'Obwód'],
                  ['superseria', 'Superseria'],
                ] as const).map(([gt, label]) => {
                  const active = groupType === gt;
                  return (
                    <Pressable
                      key={gt}
                      onPress={() => setGroupType(gt)}
                      style={[
                        styles.segmentBtn,
                        {
                          backgroundColor: active ? theme.accentSoft : theme.surface2,
                          borderColor: active ? theme.accentBorder : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          { color: active ? theme.accent : theme.textSecondary },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <Text style={[styles.label, { color: theme.textMuted }]}>RIR / intensywność</Text>
            <TextInput
              value={sectionRir}
              onChangeText={setSectionRir}
              placeholder="np. zapas 2 pow / RIR 2"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
              ]}
            />

            <Text style={[styles.label, { color: theme.textMuted }]}>Uwagi techniczne</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Wskazówki do techniki..."
              placeholderTextColor={theme.textMuted}
              multiline
              style={[
                styles.input,
                styles.textarea,
                { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
              ]}
            />

            <Text style={[styles.label, { color: theme.textMuted }]}>
              Link do wideo (https://)
            </Text>
            <TextInput
              value={videoUrl}
              onChangeText={setVideoUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="https://youtu.be/..."
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.surface2, borderColor: theme.borderStrong, color: theme.text },
              ]}
            />
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Pressable
              onPress={onClose}
              style={[
                styles.secondaryBtn,
                { backgroundColor: theme.surface2, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
                Anuluj
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={!name.trim()}
              style={[
                styles.primaryBtn,
                { backgroundColor: theme.accent, opacity: name.trim() ? 1 : 0.45 },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.accentInk }]}>
                Zapisz ćwiczenie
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
    maxHeight: '90%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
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
    padding: 16,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    fontSize: 14,
  },
  textarea: {
    minHeight: 72,
    paddingVertical: 9,
    textAlignVertical: 'top',
  },
  chips: {
    gap: 6,
    paddingBottom: 4,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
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
