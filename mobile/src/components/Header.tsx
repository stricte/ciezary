import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ViewMode } from '../../../shared';
import type { AppTheme } from '../theme';

interface HeaderProps {
  theme: AppTheme;
  viewMode: ViewMode;
  onToggleMode: () => void;
  onOpenQuickTimer: () => void;
  onToggleTheme: () => void;
}

export function Header({
  theme,
  viewMode,
  onToggleMode,
  onOpenQuickTimer,
  onToggleTheme,
}: HeaderProps) {
  const isLog = viewMode === 'log';
  return (
    <View
      style={[
        styles.wrapper,
        { backgroundColor: theme.bg, borderBottomColor: theme.border },
      ]}
    >
      <View style={styles.brandRow}>
        <View
          style={[
            styles.logoBadge,
            { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
          ]}
        >
          <Ionicons name="barbell" size={18} color={theme.accent} />
        </View>
        <Text style={[styles.title, { color: theme.text }]}>Ciężary</Text>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={onToggleMode}
          accessibilityLabel={
            isLog ? 'Przełącz na tryb Ściąga' : 'Przełącz na tryb Dziennik'
          }
          style={({ pressed }) => [
            styles.modeBtn,
            {
              backgroundColor: isLog ? theme.accentSoft : theme.surface2,
              borderColor: isLog ? theme.accentBorder : theme.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={isLog ? 'checkbox-outline' : 'eye-outline'}
            size={15}
            color={isLog ? theme.accent : theme.textSecondary}
          />
          <Text
            style={[
              styles.modeText,
              { color: isLog ? theme.accent : theme.textSecondary },
            ]}
          >
            {isLog ? 'Dziennik' : 'Ściąga'}
          </Text>
        </Pressable>

        <Pressable
          onPress={onOpenQuickTimer}
          accessibilityLabel="Minutnik przerw"
          style={({ pressed }) => [
            styles.iconBtn,
            { backgroundColor: theme.surface2, borderColor: theme.border },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="timer-outline" size={19} color={theme.textSecondary} />
        </Pressable>

        <Pressable
          onPress={onToggleTheme}
          accessibilityLabel="Zmień motyw"
          style={({ pressed }) => [
            styles.iconBtn,
            { backgroundColor: theme.surface2, borderColor: theme.border },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={theme.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
            size={18}
            color={theme.textSecondary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  modeBtn: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
