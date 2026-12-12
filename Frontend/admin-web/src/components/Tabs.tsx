export interface TabDef { id: string; label: string; dot?: boolean }

export function Tabs({ tabs, active, onChange }: { tabs: TabDef[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={t.id === active}
          className={`tab ${t.id === active ? 'active' : ''}`} onClick={() => onChange(t.id)}>
          {t.label}{t.dot && <span className="dot" aria-label="has errors" />}
        </button>
      ))}
    </div>
  );
}
