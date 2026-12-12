import { Check } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { sidebarColor, useTheme } from '../../core/theme';
import './settings.css';

/** Theme manager. A theme is a matched combination, so every card previews the combination. */
export default function Appearance() {
  const { theme, themes, setTheme, sidebarStyle, setSidebarStyle, sidebarLine, setSidebarLine } = useTheme();
  const groups = ['Light', 'Dark'] as const;
  return (
    <div className="appearance-page">
      <PageHeader title="Appearance" subtitle="Choose the palette for this browser." />
      <Card>
        <h3>Sidebar</h3>
        <p className="small muted">Dark gives a deep sidebar in the palette's own colour (Midnight is the default). White keeps it light. Match follows the palette: white for light palettes, dark for dark ones.</p>
        <div className="segmented sidebar-appearance-options" role="group" aria-label="Sidebar appearance">
          {([['dark', 'Dark'], ['light', 'White'], ['match', 'Match theme']] as const).map(([value, label]) => (
            <button type="button" key={value} className={sidebarStyle === value ? 'active' : undefined}
              aria-pressed={sidebarStyle === value} onClick={() => setSidebarStyle(value)}>{label}</button>
          ))}
        </div>
        <h3 style={{ marginTop: 18 }}>Colour line</h3>
        <p className="small muted">The thin brand-colour line at the top of the sidebar.</p>
        <div className="segmented sidebar-appearance-options" role="group" aria-label="Sidebar colour line">
          {([['animated', 'Animated'], ['still', 'Still'], ['off', 'Off']] as const).map(([value, label]) => (
            <button type="button" key={value} className={sidebarLine === value ? 'active' : undefined}
              aria-pressed={sidebarLine === value} onClick={() => setSidebarLine(value)}>{label}</button>
          ))}
        </div>
      </Card>
      {groups.map((g) => (
        <section key={g}>
          <h3 className="theme-group">{g} palettes</h3>
          <div className="theme-grid">
            {themes.filter((t) => t.group === g).map((t) => (
              <button key={t.id} className={`theme-card ${theme.id === t.id ? 'active' : ''}`} onClick={() => setTheme(t.id)} aria-pressed={theme.id === t.id}>
                <div className="preview" style={{ background: t.background ?? '#f4f5f7' }}>
                  <div className={sidebarColor(t, sidebarStyle) === '#ffffff' ? 'pv-side light' : 'pv-side'} style={{ background: sidebarColor(t, sidebarStyle), borderRight: `1px solid ${t.dark ? 'rgba(255,255,255,.12)' : '#e4e7ec'}` }}><i className="on" style={{ background: t.accent }} /><i /><i /></div>
                  <div className="pv-main"><div className="pv-hero" style={{ background: t.accent }} /><span style={{ background: t.secondary }} /><span style={{ background: t.tertiary }} /></div>
                </div>
                <div className="foot"><b>{t.name}</b>{theme.id === t.id && <Check size={16} />}</div>
                <div className="swatches"><i style={{ background: t.accent }} /><i style={{ background: t.highlight }} /><i style={{ background: t.secondary }} /><i style={{ background: t.tertiary }} /></div>
              </button>
            ))}
          </div>
        </section>
      ))}
      <Card><p className="muted small">Status colours (green, amber, red) keep their meaning in every theme.</p></Card>
    </div>
  );
}
