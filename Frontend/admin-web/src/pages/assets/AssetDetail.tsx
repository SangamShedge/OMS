import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Laptop, Pencil, Power, Tag, UserPlus, UserRound, Undo2 } from 'lucide-react';
import { Card, BackLink } from '../../components/Page';
import { DetailHero, InfoSection } from '../../components/Detail';
import { Avatar } from '../../components/Avatar';
import { Async } from '../../components/EmptyState';
import { DataTable } from '../../components/DataTable';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { decodeId, encodeId } from '../../core/idcode';
import { fmtDate, fmtInr } from '../../core/format';
import * as svc from '../../services/assets';
import { Link } from 'react-router-dom';
import { ASSET_STATUS_TEXT, ASSET_TONE, COND_TEXT } from './labels';
import { AssetFormDialog, AssignDialog, ReturnDialog } from './AssetDialogs';
import { AssetDocuments } from './AssetDocs';
import './asset-docs.css';

const BAD = { ok: false as const, status: 0, message: 'This asset link is not valid.', data: null, errors: {}, raw: {} };

/** One asset: the card, the history of who had it, and the actions that fit its status (give, take back, edit, remove). */
export default function AssetDetail() {
  const { id } = useParams(); const aid = decodeId(id);
  const nav = useNavigate(); const toast = useToast(); const confirm = useConfirm(); const { can } = useAuth();
  const manage = can('asset.manage');
  const q = useApi(() => (aid ? svc.assetDetail(aid) : Promise.resolve(BAD)), [aid]);
  const [edit, setEdit] = useState(false); const [give, setGive] = useState(false); const [back, setBack] = useState(false);
  const d = q.data; const a = d?.asset;

  async function remove() {
    if (!a || !(await confirm({ title: 'Remove asset', message: `Remove “${a.name}”? Use this only for a wrong entry. For a real disposal, set the status to Retired instead.`, confirmText: 'Remove', danger: true }))) return;
    const r = await svc.assetDeactivate(a.id); toast.result(r); if (r.ok) nav('/assets');
  }

  return (
    <div className="page">
      <BackLink to="/assets">Back to assets</BackLink>
      <Async loading={q.loading} error={q.error} hasData={!!a} onRetry={q.retry}>
        {a && d && <div className="detail-layout">
          <DetailHero icon={<Laptop size={26} />} tone="teal" title={a.name}
            subtitle={[a.category?.name, a.brand, a.model_number].filter(Boolean).join(' · ') || 'Asset'}
            tags={<><span className="tag-code">{a.asset_code}</span><ToneBadge tone={ASSET_TONE[a.status]}>{ASSET_STATUS_TEXT[a.status]}</ToneBadge></>}
            actions={manage ? <>
              {a.status === 'AVAILABLE' && <button className="btn btn-primary" onClick={() => setGive(true)}><UserPlus size={16} /> Give to employee</button>}
              {a.status === 'ASSIGNED' && <button className="btn btn-primary" onClick={() => setBack(true)}><Undo2 size={16} /> Take back</button>}
              <button className="btn" onClick={() => setEdit(true)}><Pencil size={16} /> Edit</button>
              {a.status !== 'ASSIGNED' && <button className="btn btn-danger" onClick={remove}><Power size={16} /> Remove</button>}
            </> : undefined}
            facts={[['With', a.current_holder ? a.current_holder.full_name : 'Nobody'], ['Branch', a.branch?.name ?? '—'], ['Purchased', fmtDate(a.purchase_date)],
              ['Cost', a.purchase_cost ? fmtInr(a.purchase_cost) : '—'], ['Warranty until', fmtDate(a.warranty_until)], ['Times given out', String(d.assignments.length)]]} />
          <div className="detail-split">
            <InfoSection icon={<Tag size={16} />} title="Details" rows={[
              ['Category', a.category?.name ?? '—'], ['Brand', a.brand || '—'], ['Model', a.model_number || '—'], ['Serial number', a.serial_number || '—'], ['Branch', a.branch?.name ?? '—'],
              ['Purchased', fmtDate(a.purchase_date)], ['Cost', a.purchase_cost ? fmtInr(a.purchase_cost) : '—'], ['Warranty until', fmtDate(a.warranty_until)], ['Notes', a.notes || '—', true],
            ]} />
            <InfoSection icon={<UserRound size={16} />} title="Currently with">
              {a.current_holder ? <div className="holder-card"><Avatar name={a.current_holder.full_name} size={44} /><div><b>{a.current_holder.full_name}</b><div className="small muted">{a.current_holder.employee_code}</div>
                <Link className="small" to={`/employees/${encodeId(a.current_holder.id)}`}>Open employee</Link></div></div>
                : <div className="muted">Nobody. {a.status === 'AVAILABLE' ? 'It is free to give out.' : `It is ${ASSET_STATUS_TEXT[a.status].toLowerCase()}.`}</div>}
            </InfoSection>
          </div>
          <AssetDocuments assetId={a.id} docs={d.documents ?? []} manage={manage} onChanged={q.reload} />
          <Card flush>
            <div className="card-head"><h3>History</h3></div>
            <DataTable rows={d.assignments} rowKey={(r) => r.id} emptyTitle="Never given out" emptyHint="Each time it is given to someone, a row appears here."
              columns={[
                { header: 'Employee', render: (r) => <div><b>{r.employee.full_name}</b><div className="small muted">{r.employee.employee_code}</div></div> },
                { header: 'Given', render: (r) => <div>{fmtDate(r.assigned_on)}<div className="small muted">{r.condition_on_issue ? COND_TEXT[r.condition_on_issue] : ''}{r.issue_note ? ` · ${r.issue_note}` : ''}</div></div> },
                { header: 'Returned', render: (r) => r.returned_on ? <div>{fmtDate(r.returned_on)}<div className="small muted">{r.condition_on_return ? COND_TEXT[r.condition_on_return] : ''}{r.return_note ? ` · ${r.return_note}` : ''}</div></div> : <ToneBadge tone="info">With them now</ToneBadge> },
                { header: 'By', render: (r) => r.assigned_by?.name ?? '—', hideOnMobile: true },
              ]} />
          </Card>
        </div>}
      </Async>
      <AssetFormDialog open={edit} asset={a ?? null} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); q.reload(); }} />
      <AssignDialog asset={give ? a ?? null : null} onClose={() => setGive(false)} onDone={() => { setGive(false); q.reload(); }} />
      <ReturnDialog asset={back ? a ?? null : null} onClose={() => setBack(false)} onDone={() => { setBack(false); q.reload(); }} />
    </div>
  );
}
