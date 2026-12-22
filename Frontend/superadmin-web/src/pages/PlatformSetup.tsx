/** Platform setup checklist (batch 52). */
import { useState } from 'react';
import { Check, CircleAlert, Info, ListChecks, Plus, RefreshCw, TriangleAlert, Wrench } from 'lucide-react';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Loading, PageHead } from '../components/ui';
import type { Tone } from '../components/ui';
import * as api from '../services/api';
import type { SetupItem, SetupResult } from '../services/models';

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
      </div>
      <Confirm open={ask === 'fill'} onClose={() => setAsk('')} onConfirm={() => run(false)} busy={busy} danger={false} icon={<ListChecks />}
        title="Fill In Missing?" text="Adds only what is missing. Nothing is deleted or changed." confirmLabel="Fill In" />
      <Confirm open={ask === 'pf'} onClose={() => setAsk('')} onConfirm={() => run(true)} busy={busy} icon={<TriangleAlert />}
        title="Update PF Ceiling?" text="Closes the open PF row on 16 Sep 2026 and adds the 25,000 ceiling from 17 Sep 2026." confirmLabel="Update" />
    </>
  );
}
