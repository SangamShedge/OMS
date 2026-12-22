/**
 * Enterprise Design System — Accent palettes for My Office HRMS.
 * Exactly 6 curated, high-contrast professional accents (default: Indigo).
 * Each accent defines calibrated light-mode and dark-mode shades so every
 * combination (Light/Dark app × Light/Dark sidebar) reads cleanly.
 */
export type AccentId = 'indigo' | 'blue' | 'purple' | 'emerald' | 'teal' | 'orange';

export interface AccentDef {
  id: AccentId;
  name: string;
  /** primary accent on light surfaces */
  light: string;
  /** calibrated softer/brighter accent on dark surfaces */
  dark: string;
  /** complementary secondary tone (charts, subtle accents) */
  secondary: string;
  /** complementary tertiary tone */
  tertiary: string;
  /** highlight / amber tone */
  highlight: string;
  /** 6 harmonious chart colours (light mode) */
  chartLight: string[];
  /** 6 harmonious chart colours (dark mode) */
  chartDark: string[];
}

export const ACCENTS: AccentDef[] = [
  {
    id: 'indigo',
    name: 'Indigo',
    light: '#4f46e5',
    dark: '#818cf8',
    secondary: '#0ea5e9',
    tertiary: '#8b5cf6',
    highlight: '#d97706',
    chartLight: ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#64748b'],
    chartDark: ['#818cf8', '#38bdf8', '#34d399', '#fbbf24', '#c084fc', '#94a3b8'],
  },
  {
    id: 'blue',
    name: 'Blue',
    light: '#2563eb',
    dark: '#60a5fa',
    secondary: '#0891b2',
    tertiary: '#6366f1',
    highlight: '#d97706',
    chartLight: ['#2563eb', '#0891b2', '#10b981', '#f59e0b', '#6366f1', '#64748b'],
    chartDark: ['#60a5fa', '#22d3ee', '#34d399', '#fbbf24', '#818cf8', '#94a3b8'],
  },
  {
    id: 'purple',
    name: 'Purple',
    light: '#7c3aed',
    dark: '#a78bfa',
    secondary: '#ec4899',
    tertiary: '#4f46e5',
    highlight: '#d97706',
    chartLight: ['#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#64748b'],
    chartDark: ['#a78bfa', '#38bdf8', '#34d399', '#fbbf24', '#f472b6', '#94a3b8'],
  },
  {
    id: 'emerald',
    name: 'Emerald',
    light: '#059669',
    dark: '#34d399',
    secondary: '#0284c7',
    tertiary: '#6366f1',
    highlight: '#d97706',
    chartLight: ['#059669', '#0284c7', '#6366f1', '#f59e0b', '#0d9488', '#64748b'],
    chartDark: ['#34d399', '#38bdf8', '#818cf8', '#fbbf24', '#2dd4bf', '#94a3b8'],
  },
  {
    id: 'teal',
    name: 'Teal',
    light: '#0d9488',
    dark: '#2dd4bf',
    secondary: '#2563eb',
    tertiary: '#7c3aed',
    highlight: '#d97706',
    chartLight: ['#0d9488', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#64748b'],
    chartDark: ['#2dd4bf', '#60a5fa', '#4ade80', '#fbbf24', '#a78bfa', '#94a3b8'],
  },
  {
    id: 'orange',
    name: 'Orange',
    light: '#ea580c',
    dark: '#fb923c',
    secondary: '#0d9488',
    tertiary: '#6366f1',
    highlight: '#d97706',
    chartLight: ['#ea580c', '#0d9488', '#2563eb', '#f59e0b', '#6366f1', '#64748b'],
    chartDark: ['#fb923c', '#2dd4bf', '#60a5fa', '#fbbf24', '#818cf8', '#94a3b8'],
  },
];

export const DEFAULT_ACCENT_ID: AccentId = 'indigo';

export function getAccent(id: string | null | undefined): AccentDef {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
}

// ---------------------------------------------------------------- backwards-compat exports
export interface ThemeDef {
  id: string;
  name: string;
  sidebar: string;
  accent: string;
  highlight: string;
  secondary: string;
  tertiary: string;
  chart?: string[];
  background?: string;
  dark?: boolean;
  group: 'Light' | 'Dark';
  gradient?: [string, string];
}

export const THEMES: ThemeDef[] = ACCENTS.flatMap((a) => ([
  {
    id: `${a.id}-light`,
    group: 'Light' as const,
    name: a.name,
    sidebar: '#0f172a',
    background: '#f4f6fb',
    accent: a.light,
    secondary: a.secondary,
    tertiary: a.tertiary,
    highlight: a.highlight,
    chart: a.chartLight,
  },
  {
    id: `${a.id}-dark`,
    group: 'Dark' as const,
    dark: true,
    name: `${a.name} Dark`,
    sidebar: '#0b101b',
    background: '#0c0f16',
    accent: a.dark,
    secondary: a.secondary,
    tertiary: a.tertiary,
    highlight: a.highlight,
    chart: a.chartDark,
  },
]));

export const DEFAULT_THEME_ID = 'indigo-light';
export interface Palette { id: string; name: string; light: string; dark: string }
export const PALETTES: Palette[] = ACCENTS.map((a) => ({
  id: a.id,
  name: a.name,
  light: `${a.id}-light`,
  dark: `${a.id}-dark`,
}));
export const RENAMED_THEMES: Record<string, string> = {};
