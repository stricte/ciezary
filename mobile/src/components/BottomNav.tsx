import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AppTheme } from '../theme';

export type AppTab = 'workout' | 'history' | 'plan';

interface BottomNavProps {
  theme: AppTheme;
  activeTab: AppTab;
  bottomInset: number;
  onSelectTab: (tab: AppTab) => void;
}

const ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'workout', label: 'Trening', icon: 'barbell-outline', activeIcon: 'barbell' },
  { id: 'history', label: 'Historia', icon: 'time-outline', activeIcon: 'time' },
  { id: 'plan', label: 'Plan', icon: 'list-outline', activeIcon: 'list' },
];

export function BottomNav({
  theme,
  activeTab,
  bottomInset,
  onSelectTab,
}: BottomNavProps) {
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          paddingBottom: Math.max(8, bottomInset),
        },
      ]}
    >
      {ITEMS.map((item) => {
        const active = item.id === activeTab;
        const color = active ? theme.accent : theme.textMuted;
        return (
          <Pressable
            key={item.id}
            onPress={() => onSelectTab(item.id)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <View
              style={[
                styles.iconWrap,
                active && { backgroundColor: theme.accentSoft },
              ]}
            >
              <Ionicons
                name={active ? item.activeIcon : item.icon}
                size={21}
                color={color}
              />
            </View>
            <Text style={[styles.label, { color, fontWeight: active ? '700' : '600' }]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconWrap: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 999,
  },
  label: {
    fontSize: 11,
  },
  pressed: {
    opacity: 0.72,
  },
});
