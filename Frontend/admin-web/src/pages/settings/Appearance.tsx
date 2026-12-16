import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { sidebarColor, useTheme } from '../../core/theme';
import type { ThemeMode } from '../../core/theme';
import { PALETTES, THEMES } from '../../config/themes';
import type { ThemeDef } from '../../config/themes';
import './settings.css';

const MODES: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'auto', label: 'Match my device', icon: Monitor },
];
const byId = (id: string) => THEMES.find((t) => t.id === id)!;

/** Appearance: a mode (light, dark or follow the device) and a palette. Every palette has a light and a dark version. Saved in this browser. */
export default function Appearance() {
  const { theme, mode, setMode, palette, setPalette } = useTheme();
  return (
    <div className="appearance-page">
      <PageHeader title="Appearance" subtitle="How the panel looks in this browser. Other people are not affected." />
      <Card>
        <h3>Mode</h3>
        <div className="segmented mode-seg" role="radiogroup" aria-label="Mode">
          {MODES.map((m) => (
            <button type="button" key={m.value} role="radio" aria-checked={mode === m.value} className={mode === m.value ? 'active' : undefined} onClick={() => setMode(m.value)}>
              <m.icon size={15} aria-hidden="true" />{m.label}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>{mode === 'auto' ? `Following your device: now ${theme.dark ? 'dark' : 'light'}.` : 'Each palette below has a light and a dark version; the mode decides which one you see.'}</p>
      </Card>
      <section>
          <div className="theme-group"><h3>Colour palette</h3><span className="small muted">Previewing {theme.dark ? 'dark' : 'light'} mode.</span></div>
          <div className="theme-grid">
            {PALETTES.map((p) => (
              <button key={p.id} className={`theme-card ${palette === p.id ? 'active' : ''}`} onClick={() => setPalette(p.id)} aria-pressed={palette === p.id}>
                <Preview t={byId(theme.dark ? p.dark : p.light)} />
                <div className="foot"><b>{p.name}</b>{palette === p.id && <Check size={16} />}</div>
              </button>
            ))}
          </div>
      </section>
      <p className="muted small">Status colours (green, amber, red) keep their meaning in every palette.</p>
    </div>
  );
}

/** A miniature of the real layout: header, sidebar with the active item, and two cards. */
function Preview({ t }: { t: ThemeDef }) {
  const bg = t.background ?? '#f4f5f7';
  const side = sidebarColor(t, 'light');
  const surface = t.dark ? 'color-mix(in srgb, #ffffff 7%, ' + bg + ')' : `color-mix(in srgb, #ffffff 90%, ${bg})`;
  const line = t.dark ? 'rgba(255,255,255,.13)' : `color-mix(in srgb, ${t.sidebar} 16%, ${surface})`;
  const secondarySurface = t.dark ? 'rgba(255,255,255,.08)' : `color-mix(in srgb, ${bg} 45%, ${surface})`;
  const mark = t.gradient ? `linear-gradient(120deg, ${t.gradient[0]}, ${t.gradient[1]})` : t.accent;
  return (
    <div className="preview" style={{ background: bg }} aria-hidden="true">
      <div className="pv-head" style={{ background: side, borderBottom: `1px solid ${line}` }}><i style={{ background: mark }} /><span style={{ background: line }} /></div>
      <div className="pv-body">
        <div className="pv-side" style={{ background: side, borderRight: `1px solid ${line}` }}>
          <i className="on" style={{ background: mark }} /><i style={{ background: line }} /><i style={{ background: line }} /><i style={{ background: line }} />
        </div>
        <div className="pv-main">
          <div className="pv-card" style={{ background: surface, borderColor: line }}><b style={{ background: mark }} /><span style={{ background: secondarySurface }} /></div>
          <div className="pv-card" style={{ background: surface, borderColor: line }}><b style={{ background: t.highlight }} /><span style={{ background: secondarySurface }} /></div>
        </div>
      </div>
    </div>
  );
}
