import { Check, ListTree, Moon, PanelLeft, PanelLeftOpen, RotateCcw, Sun } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { buildThemeVars, useTheme } from '../../core/theme';
import type { NavStyle, SidebarStyle, ThemeMode } from '../../core/theme';
import { ACCENTS } from '../../config/themes';
import type { AccentDef } from '../../config/themes';
import './settings.css';

const COMBINATIONS: { mode: ThemeMode; sidebar: SidebarStyle; label: string; desc: string }[] = [
  { mode: 'light', sidebar: 'dark', label: 'Light + Dark Sidebar', desc: 'Crisp light workspace with deep ink navigation' },
  { mode: 'light', sidebar: 'light', label: 'Light + Light Sidebar', desc: 'Clean, bright minimal workspace throughout' },
  { mode: 'dark', sidebar: 'dark', label: 'Dark + Dark Sidebar', desc: 'Balanced low-glare dark interface' },
  { mode: 'dark', sidebar: 'light', label: 'Dark + Light Sidebar', desc: 'Dark workspace framed by a crisp light rail' },
];

const NAV_OPTIONS: { value: NavStyle; label: string; icon: typeof ListTree }[] = [
  { value: 'popup', label: 'Popup menu', icon: PanelLeftOpen },
  { value: 'expanded', label: 'Expanded tree', icon: ListTree },
];

export default function Appearance() {
  const {
    mode, setMode,
    sidebarStyle, setSidebarStyle,
    accent, accentDef, setAccent,
    navStyle, setNavStyle,
    brandLine, setBrandLine,
    resetDefaults,
  } = useTheme();

  const isDefault = mode === 'light' && sidebarStyle === 'dark' && accent === 'indigo' && navStyle === 'popup' && brandLine;

  return (
    <div className="appearance-page">
      <PageHeader
        title="Appearance"
        subtitle="Customize workspace mode, sidebar contrast, layout, and accent colour. Saved in this browser."
        actions={
          <button type="button" className="btn btn-sm" disabled={isDefault} onClick={resetDefaults}>
            <RotateCcw size={14} aria-hidden="true" /> Reset to default
          </button>
        }
      />

      <div className="ap-layout">
        {/* Left column: controls */}
        <div className="ap-controls">
          <Card>
            <h3 className="ap-title">Application Mode</h3>
            <div className="ap-mode-grid" role="radiogroup" aria-label="Application mode">
              <button type="button" role="radio" aria-checked={mode === 'light'} className={`ap-choice ${mode === 'light' ? 'active' : ''}`} onClick={() => setMode('light')}>
                <Sun size={16} aria-hidden="true" />
                <span>Light</span>
              </button>
              <button type="button" role="radio" aria-checked={mode === 'dark'} className={`ap-choice ${mode === 'dark' ? 'active' : ''}`} onClick={() => setMode('dark')}>
                <Moon size={16} aria-hidden="true" />
                <span>Dark</span>
              </button>
            </div>
          </Card>

          <Card>
            <h3 className="ap-title">Sidebar Appearance</h3>
            <div className="ap-mode-grid" role="radiogroup" aria-label="Sidebar appearance">
              <button type="button" role="radio" aria-checked={sidebarStyle === 'dark'} className={`ap-choice ${sidebarStyle === 'dark' ? 'active' : ''}`} onClick={() => setSidebarStyle('dark')}>
                <PanelLeft size={16} aria-hidden="true" />
                <span>Dark Sidebar</span>
              </button>
              <button type="button" role="radio" aria-checked={sidebarStyle === 'light'} className={`ap-choice ${sidebarStyle === 'light' ? 'active' : ''}`} onClick={() => setSidebarStyle('light')}>
                <Sun size={16} aria-hidden="true" />
                <span>Light Sidebar</span>
              </button>
            </div>
            <div className="ap-divider" />
            <div className="ap-sub-row">
              <span className="ap-sub-label">Navigation layout</span>
              <div className="segmented mode-seg" role="radiogroup" aria-label="Navigation layout">
                {NAV_OPTIONS.map((n) => (
                  <button type="button" key={n.value} role="radio" aria-checked={navStyle === n.value} className={navStyle === n.value ? 'active' : undefined} onClick={() => setNavStyle(n.value)}>
                    <n.icon size={13} aria-hidden="true" />{n.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="ap-sub-row">
              <span className="ap-sub-label">Brand accent line</span>
              <label className="toggle ap-toggle" aria-label="Toggle brand accent line">
                <input type="checkbox" checked={brandLine} onChange={(e) => setBrandLine(e.target.checked)} />
                <span className="track" aria-hidden="true" />
                <span className="ap-toggle-state">{brandLine ? 'On' : 'Off'}</span>
              </label>
            </div>
          </Card>

          <Card>
            <h3 className="ap-title">Accent Colour</h3>
            <div className="ap-swatches" role="radiogroup" aria-label="Accent colour">
              {ACCENTS.map((a) => {
                const selected = accent === a.id;
                const swatch = mode === 'dark' ? a.dark : a.light;
                return (
                  <button
                    type="button"
                    key={a.id}
                    role="radio"
                    aria-checked={selected}
                    className={`ap-swatch ${selected ? 'active' : ''}`}
                    onClick={() => setAccent(a.id)}
                  >
                    <span className="ap-dot" style={{ background: swatch }}>
                      {selected && <Check size={14} strokeWidth={2.8} color={mode === 'dark' ? '#0f172a' : '#ffffff'} />}
                    </span>
                    <span className="ap-swatch-name">{a.name}</span>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right column: live preview + 4 combinations */}
        <div className="ap-preview-col">
          <Card>
            <div className="ap-live-head">
              <div>
                <h3 className="ap-title" style={{ marginBottom: 2 }}>Live Preview</h3>
                <p className="small muted">{mode === 'dark' ? 'Dark' : 'Light'} mode · {sidebarStyle === 'dark' ? 'Dark' : 'Light'} sidebar · {accentDef.name} accent</p>
              </div>
            </div>
            <MiniAppPreview mode={mode} sidebarStyle={sidebarStyle} accentDef={accentDef} brandLine={brandLine} navStyle={navStyle} large />
          </Card>

          <Card>
            <h3 className="ap-title">Theme Combinations</h3>
            <div className="ap-combo-grid">
              {COMBINATIONS.map((c) => {
                const active = mode === c.mode && sidebarStyle === c.sidebar;
                return (
                  <button
                    type="button"
                    key={`${c.mode}-${c.sidebar}`}
                    className={`ap-combo ${active ? 'active' : ''}`}
                    aria-pressed={active}
                    onClick={() => { setMode(c.mode); setSidebarStyle(c.sidebar); }}
                  >
                    <MiniAppPreview mode={c.mode} sidebarStyle={c.sidebar} accentDef={accentDef} brandLine={brandLine} navStyle={navStyle} />
                    <div className="ap-combo-meta">
                      <div>
                        <b>{c.label}</b>
                        <span>{c.desc}</span>
                      </div>
                      <span className={`ap-check ${active ? 'on' : ''}`} aria-hidden="true">
                        {active && <Check size={13} strokeWidth={2.8} />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <p className="muted small">Status colours (success, warning, danger) stay consistent across every accent and theme combination.</p>
    </div>
  );
}

function MiniAppPreview({
  mode, sidebarStyle, accentDef, brandLine, navStyle, large = false,
}: {
  mode: ThemeMode;
  sidebarStyle: SidebarStyle;
  accentDef: AccentDef;
  brandLine: boolean;
  navStyle: NavStyle;
  large?: boolean;
}) {
  const v = buildThemeVars(mode, sidebarStyle, accentDef);
  const bg = v['--bg'];
  const surface = v['--surface'];
  const surface2 = v['--surface-2'];
  const border = v['--border'];
  const text = v['--text'];
  const muted = v['--muted'];
  const accent = v['--accent'];
  const side = v['--sidebar'];
  const sideActive = v['--sidebar-active'];
  const sideText = v['--sidebar-text'];
  const sideMuted = v['--sidebar-muted'];
  const sideBorder = v['--sidebar-border'];
  const sideActiveText = v['--sidebar-active-text'];
  const chart = mode === 'dark' ? accentDef.chartDark : accentDef.chartLight;

  return (
    <div className={`mp ${large ? 'mp-lg' : ''}`} style={{ background: bg, borderColor: border }} aria-hidden="true">
      <div className={`mp-side ${brandLine ? 'has-accent-line' : ''}`} style={{ background: side, borderRightColor: sideBorder }}>
        <div className="mp-brand" style={{ borderBottomColor: sideBorder }}>
          <i className="mp-logo" style={{ background: accent }} />
          {large && <b style={{ color: sidebarStyle === 'dark' ? '#ffffff' : '#0f172a' }}>My Office</b>}
        </div>
        <div className="mp-nav">
          <div className="mp-item on" style={{ background: sideActive, color: sideActiveText }}>
            <i style={{ background: sidebarStyle === 'dark' ? accent : sideActiveText }} />
            <span />
          </div>
          {navStyle === 'expanded' && large && (
            <div className="mp-tree" style={{ borderLeftColor: sideBorder }}>
              <div className="mp-sub" style={{ background: sideMuted }} />
              <div className="mp-sub" style={{ background: sideMuted }} />
            </div>
          )}
          <div className="mp-item" style={{ color: sideText }}><i style={{ background: sideMuted }} /><span /></div>
          <div className="mp-item" style={{ color: sideText }}><i style={{ background: sideMuted }} /><span /></div>
          {large && <div className="mp-item" style={{ color: sideText }}><i style={{ background: sideMuted }} /><span /></div>}
        </div>
      </div>

      <div className="mp-main">
        <div className="mp-top" style={{ background: surface, borderBottomColor: border }}>
          <span className="mp-search" style={{ background: surface2, borderColor: border }} />
          <i className="mp-avatar" style={{ background: accent }} />
        </div>

        <div className="mp-body">
          {large ? (
            <>
              <div className="mp-head-row">
                <div>
                  <div className="mp-title-bar" style={{ background: text }} />
                  <div className="mp-sub-bar" style={{ background: muted }} />
                </div>
                <span className="mp-cta" style={{ background: accent, color: v['--accent-contrast'] }}>Action</span>
              </div>
              <div className="mp-kpis">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="mp-kpi" style={{ background: surface, borderColor: border }}>
                    <span className="mp-kpi-ico" style={{ background: chart[i] + '26' }} />
                    <div>
                      <b style={{ background: text }} />
                      <i style={{ background: muted }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mp-card" style={{ background: surface, borderColor: border }}>
                <div className="mp-card-head" style={{ borderBottomColor: border }}>
                  <b style={{ background: text }} />
                  <span style={{ background: v['--accent-soft'], color: v['--accent-ink'] }}>Active</span>
                </div>
                <div className="mp-bars">
                  {[62, 84, 48, 92, 70, 78, 56].map((h, i) => (
                    <span key={i} style={{ height: `${h}%`, background: i === 3 ? accent : chart[1] + '55' }} />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="mp-kpis-sm">
                <div style={{ background: surface, borderColor: border }}><i style={{ background: accent }} /></div>
                <div style={{ background: surface, borderColor: border }}><i style={{ background: chart[2] }} /></div>
              </div>
              <div className="mp-card-sm" style={{ background: surface, borderColor: border }}>
                <b style={{ background: accent }} />
                <span style={{ background: muted }} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
