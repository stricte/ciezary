import type { ThemeMode } from '../../shared';

export interface AppTheme {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentInk: string;
  accentSoft: string;
  accentBorder: string;
  done: string;
  doneSoft: string;
  doneBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
}

export const DARK_THEME: AppTheme = {
  mode: 'dark',
  bg: '#111315',
  surface: '#191c20',
  surface2: '#22262c',
  surface3: '#2a2f37',
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.14)',
  text: '#f3f4f6',
  textSecondary: '#c5cad3',
  textMuted: '#8b93a1',
  accent: '#f59e0b',
  accentHover: '#fbbf24',
  accentInk: '#111315',
  accentSoft: 'rgba(245, 158, 11, 0.13)',
  accentBorder: 'rgba(245, 158, 11, 0.34)',
  done: '#10b981',
  doneSoft: 'rgba(16, 185, 129, 0.14)',
  doneBorder: 'rgba(16, 185, 129, 0.38)',
  danger: '#ef4444',
  dangerSoft: 'rgba(239, 68, 68, 0.13)',
  dangerBorder: 'rgba(239, 68, 68, 0.35)',
};

export const LIGHT_THEME: AppTheme = {
  mode: 'light',
  bg: '#f4f5f7',
  surface: '#ffffff',
  surface2: '#eff1f4',
  surface3: '#e4e7ec',
  border: 'rgba(17, 24, 39, 0.09)',
  borderStrong: 'rgba(17, 24, 39, 0.16)',
  text: '#111827',
  textSecondary: '#374151',
  textMuted: '#6b7280',
  accent: '#d97706',
  accentHover: '#b45309',
  accentInk: '#ffffff',
  accentSoft: 'rgba(217, 119, 6, 0.1)',
  accentBorder: 'rgba(217, 119, 6, 0.3)',
  done: '#059669',
  doneSoft: 'rgba(5, 150, 105, 0.1)',
  doneBorder: 'rgba(5, 150, 105, 0.32)',
  danger: '#dc2626',
  dangerSoft: 'rgba(220, 38, 38, 0.1)',
  dangerBorder: 'rgba(220, 38, 38, 0.3)',
};

export function getTheme(mode: ThemeMode): AppTheme {
  return mode === 'light' ? LIGHT_THEME : DARK_THEME;
}
