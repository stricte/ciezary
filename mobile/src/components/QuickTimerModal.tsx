import { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AppTheme } from '../theme';

interface QuickTimerModalProps {
  theme: AppTheme;
  visible: boolean;
  onClose: () => void;
  onStart: (seconds: number, label: string) => void;
}

const PRESETS = [
  { label: '30 s', seconds: 30 },
  { label: '45 s', seconds: 45 },
  { label: '60 s', seconds: 60 },
  { label: '90 s', seconds: 90 },
  { label: '2 min', seconds: 120 },
  { label: '2:30', seconds: 150 },
  { label: '3 min', seconds: 180 },
] as const;

export function QuickTimerModal({
  theme,
  visible,
  onClose,
  onStart,
}: QuickTimerModalProps) {
  const [customSec, setCustomSec] = useState('90');

  const handleCustomStart = () => {
    const secs = Math.max(5, Math.min(3600, Math.round(Number(customSec) || 60)));
    onStart(secs, 'Przerwa');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.borderStrong },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Szybki minutnik</Text>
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

          <View style={styles.grid}>
            {PRESETS.map((p) => (
              <Pressable
                key={p.seconds}
                onPress={() => {
                  onStart(p.seconds, 'Przerwa');
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.presetBtn,
                  { backgroundColor: theme.surface2, borderColor: theme.border },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.presetText, { color: theme.text }]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.customRow}>
            <TextInput
              value={customSec}
              onChangeText={setCustomSec}
              keyboardType="number-pad"
              placeholder="sekundy"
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
            <Pressable
              onPress={handleCustomStart}
              style={[styles.startBtn, { backgroundColor: theme.accent }]}
            >
              <Ionicons name="play" size={16} color={theme.accentInk} />
              <Text style={[styles.startText, { color: theme.accentInk }]}>
                Start (s)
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
    justifyContent: 'center',
    padding: 20,
  },
  backdropTap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetBtn: {
    width: '31%',
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 14,
    fontWeight: '700',
  },
  customRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '700',
  },
  startBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  startText: {
    fontSize: 14,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.72,
  },
});
