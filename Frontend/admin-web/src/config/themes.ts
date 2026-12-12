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
}

export const THEMES: ThemeDef[] = [
  { id: 'midnight', group: 'Light', name: 'Midnight', sidebar: '#0b1220', background: '#f4f6fb', accent: '#3355ff', secondary: '#0891b2', tertiary: '#7c3aed', highlight: '#c47a06' },
  { id: 'my-office', group: 'Light', name: 'My Office', sidebar: '#17254b', background: '#e8edf7', accent: '#234fd4', secondary: '#087f9e', tertiary: '#7543bc', highlight: '#ba5c16' },
  { id: 'lagoon', group: 'Light', name: 'Emerald', sidebar: '#14392e', background: '#f3f7f5', accent: '#087050', secondary: '#126f86', tertiary: '#534a9c', highlight: '#99651b' },
  { id: 'orchid', group: 'Light', name: 'Rose', sidebar: '#432331', background: '#faf7f8', accent: '#a03558', secondary: '#316b9b', tertiary: '#6551a0', highlight: '#9e641b' },
  { id: 'bhagwa', group: 'Light', name: 'Orange', sidebar: '#49271b', background: '#ffffff', accent: '#bd4b0c', secondary: '#32776e', tertiary: '#935469', highlight: '#b57913' },
  { id: 'my-office-night', group: 'Dark', dark: true, name: 'My Office Night', sidebar: '#16203b', background: '#202c48', accent: '#9aafff', secondary: '#62d6e9', tertiary: '#c3a4ff', highlight: '#ffc17b' },
  { id: 'lagoon-night', group: 'Dark', dark: true, name: 'Emerald Night', sidebar: '#132821', background: '#192d26', accent: '#74dbb3', secondary: '#7bd5e4', tertiary: '#b8aaff', highlight: '#efc477' },
  { id: 'bhagwa-night', group: 'Dark', dark: true, name: 'Orange Night', sidebar: '#30211d', background: '#392c28', accent: '#ffad66', secondary: '#80c9ba', tertiary: '#e7a1b4', highlight: '#efd082' },
  { id: 'orchid-night', group: 'Dark', dark: true, name: 'Rose Night', sidebar: '#2c1e27', background: '#33252d', accent: '#f5a6bf', secondary: '#95cfff', tertiary: '#c4b5ff', highlight: '#f4c58d' },
];

export const DEFAULT_THEME_ID = 'midnight';
