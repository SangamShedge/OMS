import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, ChevronRight, CircleAlert, Database, Hash, Map as MapIcon, MapPin, MapPinned, Pencil, Plus, RotateCcw, Search, Download, Upload } from 'lucide-react';
import { fmtDateTime, fmtNum } from '../core/format';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Empty, Field, Loading, Modal, PageHead, Spinner, Pager, Stat, Switch, Tabs, usePaged } from '../components/ui';
import * as api from '../services/api';
import type { District, PincodeLookup, PincodeRow, State, Taluka } from '../services/models';
import PostOffices, { ExportModal, ImportModal } from './PostOffices';

type Tab = 'master' | 'offices' | 'pincodes';

export default function Locations() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'master';
  const [io, setIo] = useState<'' | 'export' | 'import'>('');
  const [gen, setGen] = useState(0);
  return (
    <>
      <PageHead icon={<MapPinned />} title="Locations" sub="Address lists used by every app" actions={<>
        <button className="btn" onClick={() => setIo('import')}><Upload />Import</button>
        <button className="btn" onClick={() => setIo('export')}><Download />Export</button>
      </>} />
      <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} items={[
        { id: 'master', label: 'States, Districts, Talukas', icon: <MapIcon /> },
        { id: 'offices', label: 'Post Offices', icon: <MapPin /> },
        { id: 'pincodes', label: 'Pincode Directory', icon: <Hash /> },
      ]} />
      <div key={gen}>{tab === 'master' ? <Master /> : tab === 'offices' ? <PostOffices /> : <Pincodes />}</div>
      <ExportModal open={io === 'export'} onClose={() => setIo('')} />
      <ImportModal open={io === 'import'} onClose={() => setIo('')} onSaved={() => setGen((g) => g + 1)} />
    </>
  );
}

// ---------------------------------------------------------------- master lists
type Kind = 'state' | 'district' | 'taluka';
type Target = { kind: Kind; id: number; name: string; code?: string; districtId?: number; stateId?: number } | null;
const KIND_LABEL: Record<Kind, string> = { state: 'State', district: 'District', taluka: 'Taluka' };

function Master() {
  const toast = useToast();
  const [inactive, setInactive] = useState(false);
  const states = useLoad(() => api.stateList('', inactive), [inactive]);
  const [state, setState] = useState<State | null>(null);
  const [district, setDistrict] = useState<District | null>(null);
  const [districts, setDistricts] = useState<District[] | null>(null);
  const [talukas, setTalukas] = useState<Taluka[] | null>(null);
  const [drop, setDrop] = useState<Target>(null);
  const [edit, setEdit] = useState<Target>(null);
  const [busy, setBusy] = useState(false);

  const loadDistricts = async (s: State | null, keep = false) => {
    if (!keep) { setDistricts(null); setTalukas(null); setDistrict(null); }
    if (!s) return;
    const r = await api.districtList(s.id, '', inactive);
    setDistricts(r.data ?? []);
  };
  const loadTalukas = async (d: District | null) => {
    setTalukas(null);
    if (!d) return;
    const r = await api.talukaList(d.id, '', inactive);
    setTalukas(r.data ?? []);
  };
  useEffect(() => { loadDistricts(state); }, [state, inactive]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadTalukas(district); }, [district, inactive]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = (kind: Kind) => {
    if (kind === 'state') states.reload();
    if (kind === 'district') loadDistricts(state, true);
    if (kind === 'taluka') loadTalukas(district);
  };

  const remove = async () => {
    if (!drop) return;
    setBusy(true);
    const r = drop.kind === 'state' ? await api.stateDeactivate(drop.id) : drop.kind === 'district' ? await api.districtDeactivate(drop.id) : await api.talukaDeactivate(drop.id);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Deactivated.' : 'Failed.'));
    if (!r.ok) return;
    if (!inactive) {
      if (drop.kind === 'state' && state?.id === drop.id) setState(null);
      if (drop.kind === 'district' && district?.id === drop.id) setDistrict(null);
    }
    refresh(drop.kind);
    setDrop(null);
  };

  const reactivate = async (t: NonNullable<Target>) => {
    const r = t.kind === 'state' ? await api.stateUpdate(t.id, { is_active: true })
      : t.kind === 'district' ? await api.districtUpdate(t.id, { is_active: true }) : await api.talukaUpdate(t.id, { is_active: true });
    toast(r.ok, r.errors.is_active?.[0] || r.message || (r.ok ? 'Activated.' : 'Failed.'));
    if (r.ok) refresh(t.kind);
  };

  return (
    <>
      <div className="row between mb">
        <span />
        <Switch checked={inactive} onChange={setInactive} label="Show Inactive" />
      </div>
      <div className="loc-cols">
        <Column title="States" items={states.data} loading={states.loading && !states.data}
          getId={(s) => s.id} getName={(s) => s.state_name} getCode={(s) => s.state_code} isActive={(s) => s.is_active !== false}
          selected={state?.id} onSelect={setState}
          onEdit={(s) => setEdit({ kind: 'state', id: s.id, name: s.state_name, code: s.state_code })}
          onDrop={(s) => setDrop({ kind: 'state', id: s.id, name: s.state_name })}
          onRestore={(s) => reactivate({ kind: 'state', id: s.id, name: s.state_name })}
          add={<AddState onAdded={() => states.reload()} />} />
        <Column title="Districts" items={districts} loading={!!state && !districts}
          placeholder={state ? undefined : 'Select a state'} getId={(d) => d.id} getName={(d) => d.district_name} isActive={(d) => d.is_active !== false}
          selected={district?.id} onSelect={setDistrict}
          onEdit={(d) => setEdit({ kind: 'district', id: d.id, name: d.district_name })}
          onDrop={(d) => setDrop({ kind: 'district', id: d.id, name: d.district_name })}
          onRestore={(d) => reactivate({ kind: 'district', id: d.id, name: d.district_name })}
          add={state && <AddOne placeholder={`New District In ${state.state_name}`} onAdd={(n) => api.districtCreate(state.id, n)} onAdded={() => loadDistricts(state, true)} field="district_name" />} />
        <Column title="Talukas" items={talukas} loading={!!district && !talukas}
          placeholder={district ? undefined : 'Select a district'} getId={(t) => t.id} getName={(t) => t.taluka_name} isActive={(t) => t.is_active !== false}
          onEdit={(t) => setEdit({ kind: 'taluka', id: t.id, name: t.taluka_name, districtId: t.district_id, stateId: t.state_id })}
          onDrop={(t) => setDrop({ kind: 'taluka', id: t.id, name: t.taluka_name })}
          onRestore={(t) => reactivate({ kind: 'taluka', id: t.id, name: t.taluka_name })}
          add={district && <AddOne placeholder={`New Taluka In ${district.district_name}`} onAdd={(n) => api.talukaCreate(district.id, n)} onAdded={() => loadTalukas(district)} field="taluka_name" />} />
      </div>
      <Confirm open={!!drop} onClose={() => setDrop(null)} onConfirm={remove} busy={busy} icon={<Ban />}
        title={`Deactivate ${drop ? KIND_LABEL[drop.kind] : ''}`} confirmLabel="Deactivate"
        text={<>“{drop?.name}” will no longer appear in address dropdowns. You can activate it again later.</>} />
      <EditLocation target={edit} states={states.data ?? []} onClose={() => setEdit(null)}
        onSaved={(kind, moved) => { refresh(kind); if (moved) toast(true, `${moved} post office(s) moved.`); }} />
    </>
  );
}

function Column<T>({ title, items, loading, placeholder, getId, getName, getCode, isActive, selected, onSelect, onEdit, onDrop, onRestore, add }: {
  title: string; items: T[] | null; loading: boolean; placeholder?: string;
  getId: (t: T) => number; getName: (t: T) => string; getCode?: (t: T) => string; isActive: (t: T) => boolean;
  selected?: number; onSelect?: (t: T) => void; onEdit: (t: T) => void; onDrop: (t: T) => void; onRestore: (t: T) => void; add?: ReactNode;
}) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (items ?? []).filter((i) => !s || getName(i).toLowerCase().includes(s) || (getCode?.(i) ?? '').toLowerCase().includes(s));
  }, [items, q, getName, getCode]);
  const off = (items ?? []).filter((i) => !isActive(i)).length;
  return (
    <section className="card loc-col">
      <div className="card-head">
        <h3>{title}</h3>
        <div className="row gap-s">{off > 0 && <Badge tone="red">{off} Inactive</Badge>}{items && <Badge tone="grey">{items.length}</Badge>}</div>
      </div>
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--line-2)' }}>
        <div className="input-wrap"><Search /><input className="input" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} disabled={!items} /></div>
      </div>
      <div className="list">
        {placeholder ? <Empty icon={<ChevronRight />} title={placeholder} /> : loading ? <Loading /> : list.length === 0 ? <Empty title="Nothing Here" /> : list.map((i) => {
          const on = isActive(i);
          return (
            <div key={getId(i)} className={`loc-item ${selected === getId(i) ? 'on' : ''}`} onClick={() => onSelect?.(i)} style={{ cursor: onSelect ? 'pointer' : 'default', opacity: on ? 1 : 0.6 }}>
              <span className="name" style={on ? undefined : { textDecoration: 'line-through' }}>{getName(i)}</span>
              {getCode && <span className="code">{getCode(i)}</span>}
              {!on && <Badge tone="red">Inactive</Badge>}
              <button className="icon-btn" title="Edit" onClick={(e) => { e.stopPropagation(); onEdit(i); }}><Pencil /></button>
              {on
                ? <button className="icon-btn danger" title="Deactivate" onClick={(e) => { e.stopPropagation(); onDrop(i); }}><Ban /></button>
                : <button className="icon-btn" title="Activate" style={{ opacity: 1, color: 'var(--green)' }} onClick={(e) => { e.stopPropagation(); onRestore(i); }}><RotateCcw /></button>}
              {onSelect && <ChevronRight />}
            </div>
          );
        })}
      </div>
      {add && <div className="loc-add">{add}</div>}
    </section>
  );
}

/** Rename (all), change code (state), move to another district (taluka). */
function EditLocation({ target, states, onClose, onSaved }: { target: Target; states: State[]; onClose: () => void; onSaved: (kind: Kind, moved: number) => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [stateId, setStateId] = useState<number | null>(null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [districts, setDistricts] = useState<District[]>([]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const key = target ? `${target.kind}-${target.id}` : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (target) {
      setName(target.name); setCode(target.code ?? ''); setStateId(target.stateId ?? null); setDistrictId(target.districtId ?? null);
      setErrors({}); setMsg('');
    }
  }
  useEffect(() => {
    if (target?.kind !== 'taluka' || !stateId) { setDistricts([]); return; }
    api.districtList(stateId).then((r) => setDistricts(r.data ?? []));
  }, [target?.kind, stateId]);

  if (!target) return null;
  const save = async () => {
    setBusy(true); setErrors({}); setMsg('');
    let r;
    if (target.kind === 'state') {
      const f: { state_name?: string; state_code?: string } = {};
      if (name.trim() !== target.name) f.state_name = name.trim();
      if (code.trim().toUpperCase() !== (target.code ?? '')) f.state_code = code.trim().toUpperCase();
      if (!Object.keys(f).length) { setBusy(false); onClose(); return; }
      r = await api.stateUpdate(target.id, f);
    } else if (target.kind === 'district') {
      if (name.trim() === target.name) { setBusy(false); onClose(); return; }
      r = await api.districtUpdate(target.id, { district_name: name.trim() });
    } else {
      const f: { taluka_name?: string; district_id?: number } = {};
      if (name.trim() !== target.name) f.taluka_name = name.trim();
      if (districtId && districtId !== target.districtId) f.district_id = districtId;
      if (!Object.keys(f).length) { setBusy(false); onClose(); return; }
      r = await api.talukaUpdate(target.id, f);
    }
    setBusy(false);
    if (!r.ok) { setMsg(r.message); setErrors(r.errors); return; }
    toast(true, r.message || 'Saved.');
    onSaved(target.kind, Number(r.raw.post_offices_moved ?? 0));
    onClose();
  };
  const nameKey = `${target.kind}_name`;
  return (
    <Modal open onClose={onClose} title={`Edit ${KIND_LABEL[target.kind]}`} icon={<Pencil />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !name.trim()} onClick={save}>{busy && <Spinner />}Save</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <Field label="Name" required error={errors[nameKey]?.[0]}><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
        {target.kind === 'state' && (
          <Field label="Code" required error={errors.state_code?.[0]}><input className="input" maxLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></Field>
        )}
        {target.kind === 'taluka' && (
          <>
            <Field label="State">
              <select className="select" value={stateId ?? ''} onChange={(e) => { setStateId(Number(e.target.value) || null); setDistrictId(null); }}>
                {states.filter((s) => s.is_active !== false).map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
              </select>
            </Field>
            <Field label="District" error={errors.district_id?.[0]} hint={districtId && districtId !== target.districtId ? 'Its pincode offices move with it.' : undefined}>
              <select className="select" value={districtId ?? ''} onChange={(e) => setDistrictId(Number(e.target.value) || null)}>
                <option value="">Select District</option>
                {districts.map((d) => <option key={d.id} value={d.id}>{d.district_name}</option>)}
              </select>
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}

function AddState({ onAdded }: { onAdded: () => void }) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!code.trim() || !name.trim()) return;
    setBusy(true);
    const r = await api.stateCreate(code.trim().toUpperCase(), name.trim());
    setBusy(false);
    if (!r.ok) { toast(false, r.errors.state_code?.[0] || r.errors.state_name?.[0] || r.message); return; }
    toast(true, r.message || 'State added.');
    setCode(''); setName(''); onAdded();
  };
  return (
    <>
      <input className="input" style={{ width: 70 }} placeholder="Code" maxLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <input className="input" placeholder="New State" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <button className="btn primary icon" disabled={busy || !code.trim() || !name.trim()} onClick={save} title="Add">{busy ? <Spinner /> : <Plus />}</button>
    </>
  );
}

function AddOne({ placeholder, onAdd, onAdded, field }: { placeholder: string; field: string; onAdd: (name: string) => Promise<{ ok: boolean; message: string; errors: Record<string, string[]> }>; onAdded: () => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const r = await onAdd(name.trim());
    setBusy(false);
    if (!r.ok) { toast(false, r.errors[field]?.[0] || Object.values(r.errors)[0]?.[0] || r.message); return; }
    toast(true, r.message || 'Added.');
    setName(''); onAdded();
  };
  return (
    <>
      <input className="input" placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <button className="btn primary icon" disabled={busy || !name.trim()} onClick={save} title="Add">{busy ? <Spinner /> : <Plus />}</button>
    </>
  );
}

// ---------------------------------------------------------------- pincodes
function Pincodes() {
  const status = useLoad(api.pincodeStatus);
  const states = useLoad(() => api.stateList());
  const s = status.data;
  return (
    <div className="stack">
      {status.error ? <div className="alert bad">{status.error}</div> : !s ? <Loading /> : !s.loaded ? (
        <div className="alert warn"><Database />Directory not loaded. Run <span className="kbd">python manage.py import_pincodes</span> on the server.</div>
      ) : (
        <div className="grid g4">
          <Stat icon={<Hash />} tone="blue" value={fmtNum(s.pincodes)} label="Pincodes" />
          <Stat icon={<MapPin />} tone="violet" value={fmtNum(s.offices)} label="Post Offices" />
          <Stat icon={<MapIcon />} tone="green" value={s.pincodes ? `${Math.round((s.pincodes_with_taluka / s.pincodes) * 100)}%` : '–'} label="With Taluka" />
          <Stat icon={<MapPinned />} tone="cyan" value={s.offices ? `${Math.round((s.offices_with_location / s.offices) * 100)}%` : '–'} label="With Coordinates" />
        </div>
      )}
      <div className="grid g2">
        <Lookup />
        <SearchBox states={states.data ?? []} />
      </div>
      {s?.loaded && (
        <Card title="Coverage By State" icon={<Database />} actions={<span className="cell-sub">Imported {fmtDateTime(s.imported_at)}</span>} body={false}>
          <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
            <table className="table">
              <thead><tr><th>State</th><th className="num">Pincodes</th></tr></thead>
              <tbody>{s.by_state.map((r) => <tr key={`${r.state_id}-${r.state}`}><td>{r.state || <span className="muted">Unmatched</span>}</td><td className="num">{fmtNum(r.pincodes)}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function Lookup() {
  const [pin, setPin] = useState('');
  const [res, setRes] = useState<PincodeLookup | null>(null);
  const po = usePaged(res?.post_offices ?? [], 10);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (p = pin) => {
    if (!/^\d{6}$/.test(p)) return;
    setBusy(true); setErr('');
    const r = await api.pincodeLookup(p);
    setBusy(false);
    if (r.ok) setRes(r.data); else { setErr(r.message); setRes(null); }
  };
  return (
    <Card title="Lookup" icon={<MapPin />}>
      <div className="row">
        <div className="input-wrap" style={{ flex: 1 }}><Hash /><input className="input" inputMode="numeric" maxLength={6} placeholder="6-Digit Pincode" value={pin}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setPin(v); if (v.length === 6) go(v); }} onKeyDown={(e) => e.key === 'Enter' && go()} /></div>
        <button className="btn primary" disabled={busy || pin.length !== 6} onClick={() => go()}>{busy ? <Spinner /> : <Search />}Find</button>
      </div>
      {err && <div className="alert bad mt-s"><CircleAlert />{err}</div>}
      {res && !res.found && <div className="alert warn mt-s"><CircleAlert />Pincode {res.pincode} is not in the directory.</div>}
      {res?.found && (
        <div className="mt">
          <dl className="dl">
            <div><dt>State</dt><dd>{res.state || '–'}</dd></div>
            <div><dt>District</dt><dd>{res.district || '–'}</dd></div>
            <div><dt>Talukas</dt><dd>{res.talukas?.join(', ') || '–'}</dd></div>
            <div><dt>Cities</dt><dd>{res.cities?.join(', ') || '–'}</dd></div>
            {res.latitude != null && <div className="full"><dt>Location</dt><dd><a href={`https://www.google.com/maps?q=${res.latitude},${res.longitude}`} target="_blank" rel="noreferrer">{res.latitude}, {res.longitude}</a></dd></div>}
          </dl>
          {!!res.post_offices?.length && (
            <div className="table-wrap mt" style={{ border: '1px solid var(--line)', borderRadius: 10 }}>
              <table className="table">
                <thead><tr><th>Post Office</th><th>Type</th><th>Taluka</th></tr></thead>
                <tbody>{po.slice.map((p, i) => (
                  <tr key={i}><td><div className="cell-main">{p.name}</div><div className="cell-sub">{p.locality}</div></td><td><Badge tone={p.is_delivery ? 'green' : 'grey'}>{p.office_type_label}</Badge></td><td>{p.taluka || '–'}</td></tr>
                ))}</tbody>
              </table>
              {po.pages > 1 && <Pager {...po} noun="post offices" />}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function SearchBox({ states }: { states: State[] }) {
  const [q, setQ] = useState('');
  const [stateId, setStateId] = useState<number | null>(null);
  const [rows, setRows] = useState<PincodeRow[] | null>(null);
  const [err, setErr] = useState('');
  const sr = usePaged(rows ?? [], 20);
  useEffect(() => {
    if (q.trim().length < 3) { setRows(null); setErr(''); return; }
    let live = true;
    const t = setTimeout(async () => {
      const r = await api.pincodeSearch(q.trim(), stateId);
      if (!live) return;
      if (r.ok) { setRows(r.data ?? []); setErr(''); } else { setErr(r.message); setRows(null); }
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [q, stateId]);
  return (
    <Card title="Search" icon={<Search />} body={false}>
      <div className="toolbar" style={{ borderBottom: rows ? undefined : 0 }}>
        <div className="input-wrap" style={{ maxWidth: 'none' }}><Search /><input className="input" placeholder="Pincode Prefix Or Area Name" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" value={stateId ?? ''} onChange={(e) => setStateId(Number(e.target.value) || null)}>
          <option value="">All States</option>
          {states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
        </select>
      </div>
      {err && <div className="card-body"><div className="alert bad">{err}</div></div>}
      {rows && (rows.length === 0 ? <Empty title="No Match" /> : (
        <><div className="table-wrap">
          <table className="table">
            <thead><tr><th>Pincode</th><th>Area</th><th>Taluka</th><th>District</th></tr></thead>
            <tbody>{sr.slice.map((r, i) => (
              <tr key={i}><td className="mono">{r.pincode}</td><td>{r.locality}</td><td>{r.taluka || '–'}</td><td><div>{r.district || '–'}</div><div className="cell-sub">{r.state}</div></td></tr>
            ))}</tbody>
          </table>
        </div><Pager {...sr} noun="matches" /></>
      ))}
    </Card>
  );
}
