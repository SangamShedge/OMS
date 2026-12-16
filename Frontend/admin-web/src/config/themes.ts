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
  /** dark mode theme: dark page, dark surfaces, light text */
  dark?: boolean;
  /** heading used on the Appearance page */
  group: 'Light' | 'Dark';
  /** multi-colour palettes: a two-colour gradient for primary buttons and the active marks */
  gradient?: [string, string];
}

export const THEMES: ThemeDef[] = [
  { id: 'midnight', group: 'Light', name: 'Midnight', sidebar: '#0b1220', background: '#edf1ff', accent: '#3355ff', secondary: '#0891b2', tertiary: '#7c3aed', highlight: '#c47a06' },
  { id: 'my-office', group: 'Light', name: 'My Office', sidebar: '#17254b', background: '#e8edf7', accent: '#234fd4', secondary: '#087f9e', tertiary: '#7543bc', highlight: '#ba5c16' },
  { id: 'lagoon', group: 'Light', name: 'Emerald', sidebar: '#14392e', background: '#eaf5ef', accent: '#087050', secondary: '#126f86', tertiary: '#534a9c', highlight: '#99651b' },
  { id: 'orchid', group: 'Light', name: 'Rose', sidebar: '#432331', background: '#f9edf2', accent: '#a03558', secondary: '#316b9b', tertiary: '#6551a0', highlight: '#9e641b' },
  { id: 'bhagwa', group: 'Light', name: 'Orange', sidebar: '#49271b', background: '#fff2e6', accent: '#bd4b0c', secondary: '#32776e', tertiary: '#935469', highlight: '#b57913' },
  { id: 'charcoal', group: 'Dark', dark: true, name: 'Charcoal', sidebar: '#161718', background: '#1b1c1e', accent: '#8ab4f8', secondary: '#78d9ec', tertiary: '#c58af9', highlight: '#fdd663', chart: ['#8ab4f8', '#fdd663', '#81c995', '#f28b82', '#c58af9', '#9aa0a6'] },
  { id: 'obsidian', group: 'Dark', dark: true, name: 'Obsidian', sidebar: '#07090e', background: '#0c0f16', accent: '#8b9cff', secondary: '#5fd4e6', tertiary: '#c4a6ff', highlight: '#f5c26b' },
  { id: 'my-office-night', group: 'Dark', dark: true, name: 'My Office Night', sidebar: '#16203b', background: '#202c48', accent: '#9aafff', secondary: '#62d6e9', tertiary: '#c3a4ff', highlight: '#ffc17b' },
  { id: 'lagoon-dark', group: 'Dark', dark: true, name: 'Emerald dark', sidebar: '#0f1312', background: '#141917', accent: '#5fd3a5', secondary: '#7bd5e4', tertiary: '#b8aaff', highlight: '#efc477' },
  { id: 'graphite', group: 'Light', name: 'Graphite', sidebar: '#111827', background: '#eef0f3', accent: '#1a73e8', secondary: '#12a4af', tertiary: '#9334e6', highlight: '#e37400', chart: ['#1a73e8', '#e37400', '#1e8e3e', '#d93025', '#9334e6', '#80868b'] },
  // multi-colour
  { id: 'aurora', group: 'Light', name: 'Aurora', sidebar: '#1b1340', background: '#f1eefe', accent: '#6d4aff', secondary: '#0fa595', tertiary: '#d6337f', highlight: '#e08a00', gradient: ['#6d4aff', '#0fa595'] },
  { id: 'aurora-dark', group: 'Dark', dark: true, name: 'Aurora dark', sidebar: '#0c0a17', background: '#120f1f', accent: '#a18bff', secondary: '#4fd8c8', tertiary: '#ff8fc4', highlight: '#ffc861', gradient: ['#a18bff', '#4fd8c8'] },
  { id: 'sunset', group: 'Light', name: 'Sunset', sidebar: '#2b1418', background: '#fff0e9', accent: '#d9432a', secondary: '#7048e8', tertiary: '#c2255c', highlight: '#e8890c', gradient: ['#e4572e', '#c2255c'] },
  { id: 'sunset-dark', group: 'Dark', dark: true, name: 'Sunset dark', sidebar: '#120c0d', background: '#1a1214', accent: '#ff8a65', secondary: '#b197fc', tertiary: '#f06595', highlight: '#ffd43b', gradient: ['#ff8a65', '#f06595'] },
  { id: 'ocean', group: 'Light', name: 'Ocean', sidebar: '#0b2239', background: '#eaf3fc', accent: '#0b6fd4', secondary: '#0c9d73', tertiary: '#7950f2', highlight: '#e07b00', gradient: ['#0b74de', '#0fa87a'] },
  { id: 'ocean-dark', group: 'Dark', dark: true, name: 'Ocean dark', sidebar: '#08111a', background: '#0d1620', accent: '#66b2ff', secondary: '#38d9a9', tertiary: '#b197fc', highlight: '#ffc078', gradient: ['#66b2ff', '#38d9a9'] },
  { id: 'bhagwa-night', group: 'Dark', dark: true, name: 'Orange Night', sidebar: '#30211d', background: '#392c28', accent: '#ffad66', secondary: '#80c9ba', tertiary: '#e7a1b4', highlight: '#efd082' },
  { id: 'orchid-night', group: 'Dark', dark: true, name: 'Rose Night', sidebar: '#2c1e27', background: '#33252d', accent: '#f5a6bf', secondary: '#95cfff', tertiary: '#c4b5ff', highlight: '#f4c58d' },
];

export const DEFAULT_THEME_ID = 'midnight';

/**
 * What the Appearance page offers: each palette has a light and a dark version, so the same palettes exist in both modes.
 * The mode (light, dark, follow the device) decides which version is shown.
 */
export interface Palette { id: string; name: string; light: string; dark: string; multi?: boolean }
export const PALETTES: Palette[] = [
  { id: 'midnight', name: 'Midnight', light: 'midnight', dark: 'obsidian' },
  { id: 'my-office', name: 'My Office', light: 'my-office', dark: 'my-office-night' },
  { id: 'neutral', name: 'Graphite', light: 'graphite', dark: 'charcoal' },
  { id: 'emerald', name: 'Emerald', light: 'lagoon', dark: 'lagoon-dark' },
  { id: 'orange', name: 'Orange', light: 'bhagwa', dark: 'bhagwa-night' },
  { id: 'ocean', name: 'Ocean', light: 'ocean', dark: 'ocean-dark', multi: true },
];
/** ids that no longer exist, mapped to their replacement */
export const RENAMED_THEMES: Record<string, string> = { 'lagoon-night': 'lagoon-dark' };
