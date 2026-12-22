/**
 * Enterprise Theme Engine for My Office HRMS.
 * Supports:
 *  - Exactly 2 application modes: Light, Dark
 *  - 6 curated accent colours (default: Indigo)
 *  - Independent sidebar appearance: Light or Dark (all 4 combinations fully crafted)
 *  - Sidebar layout: Popup menu or Expanded tree
 *  - Brand accent line: On or Off
 * Persisted in localStorage and bootstrapped synchronously in index.html to avoid flash.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ACCENTS, DEFAULT_ACCENT_ID, getAccent } from '../config/themes';
import type { AccentDef, AccentId } from '../config/themes';

// ---------------------------------------------------------------- colour maths
type RGB = [number, number, number];
const clamp = (n: number, a = 0, b = 255) => Math.min(b, Math.max(a, n));

function hexToRgb(hex: string): RGB {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbToHex = ([r, g, b]: RGB) =>
  '#' + [r, g, b].map((v) => clamp(Math.round(v)).toString(16).padStart(2, '0')).join('');

function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
const readable = (bg: string) => (contrast(bg, '#ffffff') >= contrast(bg, '#0f172a') ? '#ffffff' : '#0f172a');
export const isLight = (hex: string) => luminance(hex) > 0.5;

/** Darken `c` until it reads clearly on white (links, accent text). */
function inkOnLight(c: string): string {
  let out = c;
  for (let i = 0; i < 12 && contrast(out, '#ffffff') < 4.5; i++) out = mix(out, '#000000', 0.12);
  return out;
}
/** Lighten `c` until it reads clearly on dark surfaces. */
function inkOnDark(c: string, bg: string): string {
  let out = c;
  for (let i = 0; i < 12 && contrast(out, bg) < 4.5; i++) out = mix(out, '#ffffff', 0.12);
  return out;
}

export type ThemeMode = 'light' | 'dark';
export type SidebarStyle = 'light' | 'dark';
export type NavStyle = 'popup' | 'expanded';

export function buildThemeVars(mode: ThemeMode, sidebarStyle: SidebarStyle, accentDef: AccentDef): Record<string, string> {
  const dark = mode === 'dark';
  const sideDark = sidebarStyle === 'dark';
  const accent = dark ? accentDef.dark : accentDef.light;
  const sideAccent = sideDark ? accentDef.dark : accentDef.light;

  // Main application canvas & card surfaces (never tied to accent hue for calm enterprise look)
  const bg = dark ? '#0c0f16' : '#f4f6fb';
  const surface = dark ? '#141923' : '#ffffff';
  const surface2 = dark ? '#1b2230' : '#f8fafc';
  const border = dark ? '#263042' : '#e2e8f0';
  const borderStrong = dark ? '#344158' : '#cbd5e1';

  // Independent sidebar surface (all 4 combinations explicitly designed)
  const sidebar = sideDark ? (dark ? '#080c14' : '#0f172a') : (dark ? '#f1f5f9' : '#ffffff');
  const sidebarHover = sideDark ? (dark ? '#131b2b' : '#1b263d') : (dark ? '#e2e8f0' : '#f1f5f9');
  const sidebarActive = sideDark
    ? mix(dark ? '#131b2b' : '#1b263d', accentDef.light, 0.34)
    : mix(sidebar, accentDef.light, 0.12);
  const sidebarText = sideDark ? '#cbd5e1' : '#334155';
  const sidebarMuted = sideDark ? '#8896b0' : '#64748b';
  const sidebarBorder = sideDark ? (dark ? '#1c2536' : '#1e293b') : '#e2e8f0';
  const sidebarActiveText = sideDark ? '#ffffff' : inkOnLight(accentDef.light);

  const vars: Record<string, string> = {
    '--bg': bg,
    '--surface': surface,
    '--surface-2': surface2,
    '--border': border,
    '--border-strong': borderStrong,
    '--neutral-soft': dark ? '#202938' : '#eef2f7',
    '--text': dark ? '#f1f5f9' : '#0f172a',
    '--text-2': dark ? '#cbd5e1' : '#334155',
    '--muted': dark ? '#94a3b8' : '#475569',

    '--sidebar': sidebar,
    '--sidebar-deep': sidebar,
    '--sidebar-hover': sidebarHover,
    '--sidebar-active': sidebarActive,
    '--sidebar-text': sidebarText,
    '--sidebar-muted': sidebarMuted,
    '--sidebar-border': sidebarBorder,
    '--sidebar-active-text': sidebarActiveText,
    '--sidebar-accent': sideAccent,

    '--accent': accent,
    '--accent-hover': mix(accent, dark ? '#ffffff' : '#000000', 0.14),
    '--accent-soft': dark ? mix(surface, accent, 0.18) : mix('#ffffff', accent, 0.10),
    '--accent-soft-2': dark ? mix(surface, accent, 0.30) : mix('#ffffff', accent, 0.18),
    '--accent-contrast': readable(accent),
    '--accent-ink': dark ? inkOnDark(accent, surface) : inkOnLight(accent),
    '--accent-gradient': accent,
    '--bar-gradient': accent,
    '--highlight': accentDef.highlight,
    '--highlight-soft': dark ? mix(surface, accentDef.highlight, 0.18) : mix('#ffffff', accentDef.highlight, 0.12),
    '--highlight-ink': dark ? inkOnDark(accentDef.highlight, surface) : inkOnLight(accentDef.highlight),
    '--secondary': accentDef.secondary,
    '--secondary-soft': dark ? mix(surface, accentDef.secondary, 0.18) : mix('#ffffff', accentDef.secondary, 0.10),
    '--tertiary': accentDef.tertiary,
    '--tertiary-soft': dark ? mix(surface, accentDef.tertiary, 0.18) : mix('#ffffff', accentDef.tertiary, 0.10),
    '--highlight-gradient': accentDef.highlight,
    '--sidebar-gradient': sidebar,
    '--scene-gradient': mix(accentDef.light, '#0b1220', 0.38),
    '--wash': 'none',
    '--glow-1': 'transparent',
    '--glow-2': 'transparent',

    '--success': dark ? '#4ade80' : '#15803d',
    '--warn': dark ? '#fbbf24' : '#b45309',
    '--danger': dark ? '#f87171' : '#dc2626',
    '--info': dark ? '#60a5fa' : '#1d4ed8',
    '--success-soft': dark ? '#102c1f' : '#e6f6ec',
    '--warn-soft': dark ? '#33250e' : '#fef3dc',
    '--danger-soft': dark ? '#38191b' : '#fee8e8',
    '--info-soft': dark ? '#142647' : '#e7effd',

    '--shadow-sm': dark ? '0 1px 2px rgba(0, 0, 0, 0.40)' : '0 1px 2px rgba(15, 23, 42, 0.05), 0 1px 1px rgba(15, 23, 42, 0.03)',
    '--shadow-md': dark ? '0 8px 24px -4px rgba(0, 0, 0, 0.55)' : '0 6px 18px -4px rgba(15, 23, 42, 0.10), 0 2px 6px rgba(15, 23, 42, 0.04)',
    '--shadow-lg': dark ? '0 22px 52px -12px rgba(0, 0, 0, 0.72)' : '0 22px 52px -12px rgba(15, 23, 42, 0.24)',
  };

  const chart = dark ? accentDef.chartDark : accentDef.chartLight;
  chart.forEach((c, i) => { vars[`--chart-${i + 1}`] = c; });
  return vars;
}

// ---------------------------------------------------------------- storage keys
const MODE_KEY = 'om_mode_v3';
const SIDEBAR_KEY = 'om_sidebar_mode_v3';
const ACCENT_KEY = 'om_accent_v3';
const NAV_KEY = 'om_nav_style';
const BRAND_LINE_KEY = 'om_brand_line';

const read = (k: string) => { try { return window.localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { window.localStorage.setItem(k, v); } catch { /* optional */ } };

function readInitialMode(): ThemeMode {
  return read(MODE_KEY) === 'dark' ? 'dark' : 'light';
}
function readInitialSidebar(): SidebarStyle {
  return read(SIDEBAR_KEY) === 'light' ? 'light' : 'dark';
}
function readInitialAccent(): AccentId {
  const v = read(ACCENT_KEY);
  return (ACCENTS.some((a) => a.id === v) ? v : DEFAULT_ACCENT_ID) as AccentId;
}
function readInitialNav(): NavStyle {
  return read(NAV_KEY) === 'expanded' ? 'expanded' : 'popup';
}
function readInitialBrandLine(): boolean {
  return read(BRAND_LINE_KEY) !== 'off';
}

function applyTheme(mode: ThemeMode, sidebarStyle: SidebarStyle, accentDef: AccentDef, brandLine: boolean) {
  const root = document.documentElement;
  const vars = buildThemeVars(mode, sidebarStyle, accentDef);
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  root.dataset.mode = mode;
  root.dataset.sidebar = sidebarStyle;
  root.dataset.accent = accentDef.id;
  root.dataset.theme = `${accentDef.id}-${mode}`;
  root.dataset.brandLine = brandLine ? 'on' : 'off';
  delete root.dataset.multi;
  root.style.colorScheme = mode;
  root.style.backgroundColor = vars['--bg'];
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sidebarStyle === 'dark' ? vars['--sidebar'] : vars['--accent']);
}

// ---------------------------------------------------------------- context
interface ThemeValue {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  sidebarStyle: SidebarStyle;
  setSidebarStyle: (s: SidebarStyle) => void;
  accent: AccentId;
  accentDef: AccentDef;
  setAccent: (id: AccentId) => void;
  navStyle: NavStyle;
  setNavStyle: (s: NavStyle) => void;
  brandLine: boolean;
  setBrandLine: (on: boolean) => void;
  resetDefaults: () => void;
  chart: string[];
  /** convenience compatibility flag */
  theme: { id: string; dark: boolean; accent: string; name: string };
}

const Ctx = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readInitialMode);
  const [sidebarStyle, setSidebarStyleState] = useState<SidebarStyle>(readInitialSidebar);
  const [accent, setAccentState] = useState<AccentId>(readInitialAccent);
  const [navStyle, setNavStyleState] = useState<NavStyle>(readInitialNav);
  const [brandLine, setBrandLineState] = useState<boolean>(readInitialBrandLine);

  const accentDef = useMemo(() => getAccent(accent), [accent]);

  useEffect(() => {
    applyTheme(mode, sidebarStyle, accentDef, brandLine);
  }, [mode, sidebarStyle, accentDef, brandLine]);

  const setMode = useCallback((m: ThemeMode) => { setModeState(m); write(MODE_KEY, m); }, []);
  const setSidebarStyle = useCallback((s: SidebarStyle) => { setSidebarStyleState(s); write(SIDEBAR_KEY, s); }, []);
  const setAccent = useCallback((id: AccentId) => { setAccentState(id); write(ACCENT_KEY, id); }, []);
  const setNavStyle = useCallback((s: NavStyle) => { setNavStyleState(s); write(NAV_KEY, s); }, []);
  const setBrandLine = useCallback((on: boolean) => { setBrandLineState(on); write(BRAND_LINE_KEY, on ? 'on' : 'off'); }, []);

  const resetDefaults = useCallback(() => {
    setModeState('light'); write(MODE_KEY, 'light');
    setSidebarStyleState('dark'); write(SIDEBAR_KEY, 'dark');
    setAccentState(DEFAULT_ACCENT_ID); write(ACCENT_KEY, DEFAULT_ACCENT_ID);
    setNavStyleState('popup'); write(NAV_KEY, 'popup');
    setBrandLineState(true); write(BRAND_LINE_KEY, 'on');
  }, []);

  const value = useMemo<ThemeValue>(() => ({
    mode,
    setMode,
    sidebarStyle,
    setSidebarStyle,
    accent,
    accentDef,
    setAccent,
    navStyle,
    setNavStyle,
    brandLine,
    setBrandLine,
    resetDefaults,
    chart: mode === 'dark' ? accentDef.chartDark : accentDef.chartLight,
    theme: {
      id: `${accentDef.id}-${mode}`,
      dark: mode === 'dark',
      accent: mode === 'dark' ? accentDef.dark : accentDef.light,
      name: accentDef.name,
    },
  }), [mode, setMode, sidebarStyle, setSidebarStyle, accent, accentDef, setAccent, navStyle, setNavStyle, brandLine, setBrandLine, resetDefaults]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used inside ThemeProvider');
  return v;
}
