import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatSeconds } from '../../../shared';
import type { RestTimerState } from '../hooks/useRestTimer';
import type { AppTheme } from '../theme';

interface RestTimerBarProps {
  theme: AppTheme;
  timer: RestTimerState;
  onAdjust: (delta: number) => void;
  onTogglePause: () => void;
  onStop: () => void;
}

export function RestTimerBar({
  theme,
  timer,
  onAdjust,
  onTogglePause,
  onStop,
}: RestTimerBarProps) {
  if (!timer.active) return null;

  const progress =
    timer.totalSeconds > 0
      ? Math.min(1, Math.max(0, timer.remainingSeconds / timer.totalSeconds))
      : 0;
  const barColor = timer.finished ? theme.done : theme.accent;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface2,
          borderColor: timer.finished ? theme.doneBorder : theme.accentBorder,
        },
      ]}
    >
      <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
        <View
          style={[
            styles.progressFill,
            { backgroundColor: barColor, width: `${progress * 100}%` },
          ]}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.infoCol}>
          <Text style={[styles.label, { color: theme.textMuted }]} numberOfLines={1}>
            {timer.finished ? 'Koniec przerwy!' : timer.label || 'Przerwa'}
          </Text>
          <Text style={[styles.time, { color: timer.finished ? theme.done : theme.text }]}>
            {timer.finished ? '0:00' : formatSeconds(timer.remainingSeconds)}
          </Text>
        </View>

        <View style={styles.controlsRow}>
          <Pressable
            onPress={() => onAdjust(-15)}
            style={({ pressed }) => [
              styles.chipBtn,
              { backgroundColor: theme.surface3, borderColor: theme.border },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.chipText, { color: theme.textSecondary }]}>−15s</Text>
          </Pressable>

          <Pressable
            onPress={() => onAdjust(15)}
            style={({ pressed }) => [
              styles.chipBtn,
              { backgroundColor: theme.surface3, borderColor: theme.border },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.chipText, { color: theme.textSecondary }]}>+15s</Text>
          </Pressable>

          {!timer.finished && (
            <Pressable
              onPress={onTogglePause}
              accessibilityLabel={timer.paused ? 'Wznów' : 'Pauza'}
              style={({ pressed }) => [
                styles.iconBtn,
                { backgroundColor: theme.surface3, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={timer.paused ? 'play' : 'pause'}
                size={16}
                color={theme.text}
              />
            </Pressable>
          )}

          <Pressable
            onPress={onStop}
            accessibilityLabel="Zamknij minutnik"
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="close" size={18} color={theme.danger} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  progressTrack: {
    height: 3,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
  time: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipBtn: {
    height: 34,
    paddingHorizontal: 9,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
