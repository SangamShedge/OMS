/** Platform setup checklist + developer renumber (batch 52). */
import { useState } from 'react';
import { Check, CircleAlert, Hammer, Info, ListChecks, ListOrdered, Plus, RefreshCw, TriangleAlert, Wrench } from 'lucide-react';
import { fmtNum } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Loading, PageHead, Spinner, Seg } from '../components/ui';
import type { Tone } from '../components/ui';
import * as api from '../services/api';
import type { RenumberTables, SetupItem, SetupResult } from '../services/models';

const STATUS: Record<SetupItem['status'], { label: string; tone: Tone; icon: JSX.Element }> = {
  ok: { label: 'Ready', tone: 'green', icon: <Check /> },
  added: { label: 'Added', tone: 'green', icon: <Plus /> },
  missing: { label: 'Missing', tone: 'amber', icon: <CircleAlert /> },
  warning: { label: 'Check', tone: 'red', icon: <TriangleAlert /> },
  info: { label: 'Info', tone: 'grey', icon: <Info /> },
};

export default function PlatformSetup() {
  const toast = useToast();
  const st = useLoad(() => api.setupStatus());
  const [result, setResult] = useState<SetupResult | null>(null);
  const [ask, setAsk] = useState<'' | 'fill' | 'pf'>('');
  const [busy, setBusy] = useState(false);
  const data = result ?? st.data;
  const missing = data?.items.filter((i) => i.status === 'missing').length ?? 0;
  const pfWarn = data?.items.some((i) => i.key === 'statutory_rates' && i.status === 'warning');
  const run = async (fix: boolean) => {
    setBusy(true);
    const r = await api.setupRun(fix);
    setBusy(false); setAsk('');
    toast(r.ok, r.message || (r.ok ? 'Done.' : 'Failed.'));
    if (r.ok && r.data) setResult(r.data);
  };
  const recheck = () => { setResult(null); st.reload(); };

  return (
    <>
      <PageHead icon={<Wrench />} title="Platform Setup" sub="Shared data every company needs. Safe to run again after each deploy."
        actions={<>
          <button className="btn" onClick={recheck}><RefreshCw />Check Again</button>
          {pfWarn && <button className="btn" onClick={() => setAsk('pf')}><TriangleAlert />Update PF Ceiling</button>}
          <button className="btn primary" disabled={!missing || busy} onClick={() => setAsk('fill')}><ListChecks />Fill In Missing{missing ? ` (${missing})` : ''}</button>
        </>} />
      <div className="stack">
        {st.loading && !data ? <Loading /> : st.error && !data ? <div className="alert bad">{st.error}</div> : data && (
          <Card body={false} title="Checklist" icon={<ListChecks />} actions={result?.applied ? <Badge tone="green">Applied</Badge> : missing === 0 ? <Badge tone="green">All Set</Badge> : <Badge tone="amber">{missing} To Add</Badge>}>
            <div className="check-list">
              {data.items.map((i) => {
                const s = STATUS[i.status] ?? STATUS.info;
                return (
                  <div key={i.key}>
                    <span className={`ic t-${s.tone}`}>{s.icon}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="row gap-s"><span className="cell-main">{i.label}</span><Badge tone={s.tone}>{s.label}</Badge></div>
                      <div className="cell-sub">{i.detail}</div>
                      {i.added.length > 0 && <ul>{i.added.map((a) => <li key={a}>{a}</li>)}</ul>}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
        <Renumber />
      </div>
      <Confirm open={ask === 'fill'} onClose={() => setAsk('')} onConfirm={() => run(false)} busy={busy} danger={false} icon={<ListChecks />}
        title="Fill In Missing?" text="Adds only what is missing. Nothing is deleted or changed." confirmLabel="Fill In" />
      <Confirm open={ask === 'pf'} onClose={() => setAsk('')} onConfirm={() => run(true)} busy={busy} icon={<TriangleAlert />}
        title="Update PF Ceiling?" text="Closes the open PF row on 16 Sep 2026 and adds the 25,000 ceiling from 17 Sep 2026." confirmLabel="Update" />
    </>
  );
}

function Renumber() {
  const toast = useToast();
  const [tables, setTables] = useState<'all' | 'location' | 'platform'>('all');
  const [data, setData] = useState<RenumberTables | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ask, setAsk] = useState(false);
  const go = async (confirm: boolean) => {
    setBusy(true); setMsg('');
    const r = await api.platformRenumber(tables, confirm);
    setBusy(false); setAsk(false);
    if (!r.ok) { setMsg(r.message); return; }
    setData(r.data);
    if (confirm) toast(true, r.message || 'Renumbered.');
  };
  return (
    <Card title="Clean IDs Before Export" icon={<ListOrdered />} actions={<Badge tone="violet" icon={<Hammer />}>Developer PC Only</Badge>}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="cell-sub">Renumbers location, tax and statutory rows to 1, 2, 3… before the SQL export. MySQL only, and refused on live servers.</div>
        <div className="row wrap">
          <Seg value={tables} onChange={(v) => { setTables(v); setData(null); }} items={[{ id: 'all', label: 'All' }, { id: 'location', label: 'Location' }, { id: 'platform', label: 'Tax And Statutory' }]} />
          <button className="btn" disabled={busy} onClick={() => go(false)}>{busy && !ask ? <Spinner /> : <RefreshCw />}Preview</button>
          {data && !data.applied && data.changes > 0 && <button className="btn danger" disabled={busy} onClick={() => setAsk(true)}><ListOrdered />Renumber</button>}
        </div>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        {data && (
          <>
            {data.applied ? <div className="alert ok"><Check />Renumbered.</div> : data.changes === 0 && <div className="alert ok"><Check />Nothing to change.</div>}
            <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: 10 }}>
              <table className="table">
                <thead><tr><th>Table</th><th className="num">Rows</th><th className="num">Max ID</th><th className="num">Changing</th></tr></thead>
                <tbody>{data.tables.map((t) => <tr key={t.table}><td className="mono">{t.table}</td><td className="num">{fmtNum(t.rows)}</td><td className="num">{fmtNum(t.max_id)}</td><td className="num">{fmtNum(t.ids_changing)}</td></tr>)}</tbody>
              </table>
            </div>
            {data.references.length > 0 && <div className="cell-sub">Links that follow: {data.references.map((r) => `${r.table}.${r.column} (${fmtNum(r.rows)})`).join(', ')}</div>}
          </>
        )}
      </div>
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={() => go(true)} busy={busy} icon={<ListOrdered />}
        title="Renumber IDs?" text="Take a backup first. Never run this on live once companies use it." confirmLabel="Renumber" />
    </Card>
  );
}
