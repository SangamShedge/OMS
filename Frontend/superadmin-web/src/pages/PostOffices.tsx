/** Post offices (batch 43): paged list, add / edit / delete, plus location Export and Import. */
import { useEffect, useRef, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { CircleAlert, Download, FileSpreadsheet, MapPin, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { fmtNum } from '../core/format';
import { saveBlob } from '../core/http';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Empty, Field, Loading, Modal, Seg, Spinner, Switch } from '../components/ui';
import * as api from '../services/api';
import { checkAll, rules as R } from '../core/validate';
import type { District, ImportResult, Office, State, Taluka } from '../services/models';

const TYPES = [{ id: 'HO', label: 'Head Office' }, { id: 'PO', label: 'Sub Office' }, { id: 'BO', label: 'Branch Office' }];

/** State > District > Taluka selects that load their own lists. */
function useCascade(stateId: number | null, districtId: number | null) {
  const states = useLoad(() => api.stateList());
  const [districts, setDistricts] = useState<District[]>([]);
  const [talukas, setTalukas] = useState<Taluka[]>([]);
  useEffect(() => { setDistricts([]); if (stateId) api.districtList(stateId).then((r) => setDistricts(r.data ?? [])); }, [stateId]);
  useEffect(() => { setTalukas([]); if (districtId) api.talukaList(districtId).then((r) => setTalukas(r.data ?? [])); }, [districtId]);
  return { states: states.data ?? [], districts, talukas };
}

export default function PostOffices() {
  const toast = useToast();
  const [stateId, setStateId] = useState<number | null>(null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [talukaId, setTalukaId] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [unlinked, setUnlinked] = useState(false);
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<Office | 'new' | null>(null);
  const [drop, setDrop] = useState<Office | null>(null);
  const [busy, setBusy] = useState(false);
  const c = useCascade(stateId, districtId);
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  useEffect(() => { setPage(1); }, [stateId, districtId, talukaId, search, type, unlinked]);
  const digits = /^\d+$/.test(search);
  const [nonce, setNonce] = useState(0);
  const [list, setList] = useState<{ loading: boolean; data: Office[] | null; error: string }>({ loading: true, data: null, error: '' });
  const [pg, setPg] = useState<{ total: number; total_pages: number } | null>(null);
  useEffect(() => {
    let live = true;
    setList((x) => ({ ...x, loading: true }));
    api.officeList({
      page, page_size: 50,
      ...(stateId ? { state_id: stateId } : {}), ...(districtId ? { district_id: districtId } : {}), ...(talukaId ? { taluka_id: talukaId } : {}),
      ...(search ? (digits ? { pincode: search } : { search }) : {}), ...(type ? { office_type: type } : {}), ...(unlinked ? { unlinked: 'taluka' } : {}),
    }).then((r) => {
      if (!live) return;
      setList({ loading: false, data: r.ok ? r.data ?? [] : null, error: r.ok ? '' : r.message });
      setPg((r.raw as { pagination?: { total: number; total_pages: number } }).pagination ?? null);
    });
    return () => { live = false; };
  }, [page, stateId, districtId, talukaId, search, type, unlinked, digits, nonce]);
  const reload = () => setNonce((n) => n + 1);

  const remove = async () => {
    if (!drop) return;
    setBusy(true);
    const r = await api.officeDelete(drop.id);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Deleted.' : 'Failed.'));
    if (r.ok) { setDrop(null); reload(); }
  };
  const rows = list.data ?? [];

  return (
    <Card body={false}>
      <div className="toolbar">
        <div className="input-wrap"><Search /><input className="input" placeholder="Pincode Or Office Name" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" style={{ maxWidth: 170 }} value={stateId ?? ''} onChange={(e) => { setStateId(Number(e.target.value) || null); setDistrictId(null); setTalukaId(null); }}>
          <option value="">All States</option>{c.states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
        </select>
        <select className="select" style={{ maxWidth: 170 }} value={districtId ?? ''} disabled={!stateId} onChange={(e) => { setDistrictId(Number(e.target.value) || null); setTalukaId(null); }}>
          <option value="">All Districts</option>{c.districts.map((d) => <option key={d.id} value={d.id}>{d.district_name}</option>)}
        </select>
        <select className="select" style={{ maxWidth: 170 }} value={talukaId ?? ''} disabled={!districtId || unlinked} onChange={(e) => setTalukaId(Number(e.target.value) || null)}>
          <option value="">All Talukas</option>{c.talukas.map((t) => <option key={t.id} value={t.id}>{t.taluka_name}</option>)}
        </select>
        <select className="select" style={{ maxWidth: 150 }} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All Types</option>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <Switch checked={unlinked} onChange={(v) => { setUnlinked(v); if (v) setTalukaId(null); }} label="No Taluka" />
        <button className="btn primary" style={{ marginLeft: 'auto' }} onClick={() => setEdit('new')}><Plus />Add Post Office</button>
      </div>
      {list.loading && !list.data ? <Loading /> : list.error ? <div className="card-body"><div className="alert bad">{list.error}</div></div> : rows.length === 0 ? (
        <Empty icon={<MapPin />} title="No Post Offices" />
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Pincode</th><th>Post Office</th><th>Type</th><th>Taluka</th><th>District</th><th /></tr></thead>
              <tbody>{rows.map((o) => (
                <tr key={o.id} className="click" onClick={() => setEdit(o)}>
                  <td className="mono">{o.pincode}</td>
                  <td><div className="cell-main">{o.office_name}</div><div className="cell-sub">{o.locality}</div></td>
                  <td><Badge tone={o.is_delivery ? 'green' : 'grey'}>{o.office_type_label}</Badge></td>
                  <td>{o.taluka_name || <Badge tone="amber">Not Linked</Badge>}</td>
                  <td><div>{o.district_name || '–'}</div><div className="cell-sub">{o.state_name}</div></td>
                  <td className="act" onClick={(e) => e.stopPropagation()}>
                    <button className="icon-btn" title="Edit" onClick={() => setEdit(o)}><Pencil /></button>
                    <button className="icon-btn" title="Delete" onClick={() => setDrop(o)}><Trash2 /></button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {pg && pg.total_pages > 1 && (
            <div className="pager">
              <span>Page {page} of {fmtNum(pg.total_pages)} · {fmtNum(pg.total)} offices</span>
              <div className="btns">
                <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                <button className="btn sm" disabled={page >= pg.total_pages} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            </div>
          )}
        </>
      )}
      <OfficeForm target={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />
      <Confirm open={!!drop} onClose={() => setDrop(null)} onConfirm={remove} busy={busy} icon={<Trash2 />} confirmLabel="Delete" permanent
        title="Delete Post Office?" text={drop ? `${drop.office_name} (${drop.pincode}) is removed from PIN lookups. Saved addresses keep their text.` : ''} />
    </Card>
  );
}

// ---------------------------------------------------------------- add / edit
const BLANK = { pincode: '', office_name: '', locality: '', office_type: 'BO', is_delivery: true, state_id: '', district_id: '', taluka_id: '', head_office: '', division: '', region: '', circle: '', latitude: '', longitude: '' };
type F = typeof BLANK;

function OfficeForm({ target, onClose, onSaved }: { target: Office | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<F>(BLANK);
  const [orig, setOrig] = useState<F>(BLANK);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const c = useCascade(Number(f.state_id) || null, Number(f.district_id) || null);
  const editing = target && target !== 'new' ? target : null;
  useEffect(() => {
    if (!target) return;
    setErrors({}); setMsg('');
    if (target === 'new') { setF(BLANK); setOrig(BLANK); return; }
    const s = (v: unknown) => (v == null ? '' : String(v));
    const v: F = {
      pincode: target.pincode, office_name: target.office_name, locality: target.locality, office_type: target.office_type, is_delivery: target.is_delivery,
      state_id: s(target.state_id), district_id: s(target.district_id), taluka_id: s(target.taluka_id), head_office: target.head_office, division: target.division,
      region: target.region, circle: target.circle, latitude: s(target.latitude), longitude: s(target.longitude),
    };
    setF(v); setOrig(v);
  }, [target]);
  const set = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    const bad = checkAll({ pincode: [f.pincode, R.required, R.pincode], office_name: [f.office_name, R.required], latitude: [f.latitude, R.num(-90, 90)], longitude: [f.longitude, R.num(-180, 180)] });
    if (Object.keys(bad).length) { setErrors(bad); return; }
    setBusy(true); setErrors({}); setMsg('');
    const body: Record<string, unknown> = {};
    (Object.keys(f) as (keyof F)[]).forEach((k) => {
      if (editing && f[k] === orig[k]) return;
      const v = f[k];
      if (k === 'is_delivery') { body[k] = v; return; }
      if (k === 'state_id' || k === 'district_id' || k === 'taluka_id') { body[k] = v ? Number(v) : null; return; }
      if (k === 'latitude' || k === 'longitude') { body[k] = v === '' ? null : Number(v); return; }
      body[k] = String(v).trim();
    });
    // the most specific link wins on the server; send only that one
    if (body.taluka_id) { delete body.district_id; delete body.state_id; } else if (body.district_id) delete body.state_id;
    if (editing && Object.keys(body).length === 0) { onClose(); return; }
    const r = editing ? await api.officeUpdate(editing.id, body) : await api.officeCreate(body);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); setErrors(r.errors); return; }
    const changed = (r.raw as { changed?: string[] }).changed ?? (r.data as unknown as { changed?: string[] })?.changed;
    toast(true, changed?.length ? `Saved: ${changed.join(', ')}.` : r.message || 'Saved.');
    onSaved();
  };
  const e = (k: string) => errors[k]?.[0];
  const inp = (k: keyof F, props: InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input className={`input ${e(k) ? 'err' : ''}`} value={String(f[k])} onChange={(ev) => set(k, ev.target.value as never)} {...props} />;
  return (
    <Modal open={!!target} onClose={onClose} wide title={editing ? 'Edit Post Office' : 'Add Post Office'} icon={<MapPin />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>{busy && <Spinner />}Save</button></>}>
      {msg && <div className="alert bad mb"><CircleAlert />{msg}</div>}
      <div className="form-grid">
        <Field label="Pincode" required error={e('pincode')}>{inp('pincode', { inputMode: 'numeric', maxLength: 6 })}</Field>
        <Field label="Office Name" required error={e('office_name')}>{inp('office_name')}</Field>
        <Field label="Locality" error={e('locality')} hint="Empty uses the office name.">{inp('locality')}</Field>
        <Field label="Type" error={e('office_type')}>
          <Seg value={f.office_type} onChange={(v) => set('office_type', v)} items={TYPES.map((t) => ({ id: t.id, label: t.id }))} />
        </Field>
        <div className="section-title">Link</div>
        <Field label="State" error={e('state_id')}>
          <select className="select" value={f.state_id} onChange={(ev) => setF((x) => ({ ...x, state_id: ev.target.value, district_id: '', taluka_id: '' }))}>
            <option value="">Not Linked</option>{c.states.map((s: State) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
          </select>
        </Field>
        <Field label="District" error={e('district_id')}>
          <select className="select" value={f.district_id} disabled={!f.state_id} onChange={(ev) => setF((x) => ({ ...x, district_id: ev.target.value, taluka_id: '' }))}>
            <option value="">Not Linked</option>{c.districts.map((d) => <option key={d.id} value={d.id}>{d.district_name}</option>)}
          </select>
        </Field>
        <Field label="Taluka" error={e('taluka_id')} hint="District and state follow the taluka.">
          <select className="select" value={f.taluka_id} disabled={!f.district_id} onChange={(ev) => set('taluka_id', ev.target.value)}>
            <option value="">Not Linked</option>{c.talukas.map((t) => <option key={t.id} value={t.id}>{t.taluka_name}</option>)}
          </select>
        </Field>
        <div className="field"><label>Delivery</label><div className="row" style={{ height: 38 }}><Switch checked={f.is_delivery} onChange={(v) => set('is_delivery', v)} label="Delivers Mail" /></div></div>
        <div className="section-title">Postal Details</div>
        <Field label="Head Office" error={e('head_office')}>{inp('head_office')}</Field>
        <Field label="Division" error={e('division')}>{inp('division')}</Field>
        <Field label="Region" error={e('region')}>{inp('region')}</Field>
        <Field label="Circle" error={e('circle')}>{inp('circle')}</Field>
        <Field label="Latitude" error={e('latitude')}>{inp('latitude', { inputMode: 'decimal' })}</Field>
        <Field label="Longitude" error={e('longitude')}>{inp('longitude', { inputMode: 'decimal' })}</Field>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- export
const PARTS = [{ id: 'states', label: 'States' }, { id: 'districts', label: 'Districts' }, { id: 'talukas', label: 'Talukas' }, { id: 'pincodes', label: 'Post Offices' }];

export function ExportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const states = useLoad(() => api.stateList());
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [parts, setParts] = useState<string[]>(['states', 'districts', 'talukas', 'pincodes']);
  const [csvPart, setCsvPart] = useState('pincodes');
  const [stateId, setStateId] = useState('');
  const [inactive, setInactive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (open) setMsg(''); }, [open]);
  const go = async () => {
    setBusy(true); setMsg('');
    const body = { format, ...(format === 'xlsx' ? { parts } : { part: csvPart }), ...(stateId ? { state_id: Number(stateId) } : {}), ...(inactive ? { include_inactive: true } : {}) };
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const r = await api.locExport(body, `location_master_${day}.${format === 'csv' ? 'csv' : 'xlsx'}`);
    setBusy(false);
    if (!r.ok || !r.data) { setMsg(r.message); return; }
    saveBlob(r.data.blob, r.data.filename);
    toast(true, 'Download started.');
    onClose();
  };
  const toggle = (p: string) => setParts((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]));
  return (
    <Modal open={open} onClose={onClose} title="Export Locations" icon={<Download />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || (format === 'xlsx' && !parts.length)} onClick={go}>{busy ? <Spinner /> : <Download />}Download</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        <Seg value={format} onChange={setFormat} items={[{ id: 'xlsx', label: 'Excel' }, { id: 'csv', label: 'CSV (Whole India)' }]} />
        {format === 'xlsx' ? (
          <Field label="Sheets" hint="Excel holds up to 50,000 post offices. Pick a state for one file of a state.">
            <div className="chips">{PARTS.map((p) => <button type="button" key={p.id} className={`chip ${parts.includes(p.id) ? 'on' : ''}`} onClick={() => toggle(p.id)}>{p.label}</button>)}</div>
          </Field>
        ) : (
          <Field label="Table"><select className="select" value={csvPart} onChange={(e) => setCsvPart(e.target.value)}>{PARTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
        )}
        <Field label="State">
          <select className="select" value={stateId} onChange={(e) => setStateId(e.target.value)}>
            <option value="">All States</option>{(states.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
          </select>
        </Field>
        <Switch checked={inactive} onChange={setInactive} label="Include Inactive" />
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- import
export function ImportModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (open) { setFile(null); setRes(null); setMsg(''); } }, [open]);
  const send = async (f: File, confirm: boolean) => {
    setBusy(true); setMsg('');
    const r = await api.locImport(f, confirm);
    setBusy(false);
    if (r.data) setRes(r.data);
    if (!r.ok) { setMsg(r.message); return; }
    if (confirm) { toast(true, r.message || 'Saved.'); onSaved(); onClose(); }
  };
  const pick = (f: File | null) => { setFile(f); setRes(null); if (f) send(f, false); };
  const changes = res ? Object.values(res.counts).reduce((s, c) => s + c.created + c.updated, 0) : 0;
  return (
    <Modal open={open} onClose={onClose} wide title="Import Locations" icon={<Upload />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy || !file || !res || res.errors_total > 0 || !changes} onClick={() => file && send(file, true)}>{busy && <Spinner />}Save {changes ? fmtNum(changes) : ''} Changes</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="alert info"><CircleAlert />Upload an edited export. A row with an ID updates that row, a blank ID adds a new one. Nothing is ever deleted. Up to 5,000 rows.</div>
        <input ref={ref} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { pick(e.target.files?.[0] ?? null); e.target.value = ''; }} />
        <div className="row">
          <button className="btn" onClick={() => ref.current?.click()}><FileSpreadsheet />{file ? 'Choose Another File' : 'Choose File'}</button>
          {file && <span className="cell-sub">{file.name}</span>}
          {busy && <Spinner />}
        </div>
        {msg && <div className="alert bad"><CircleAlert />{msg}</div>}
        {res && (
          <>
            <div className="table-wrap" style={{ border: '1px solid var(--line)', borderRadius: 10 }}>
              <table className="table">
                <thead><tr><th>Sheet</th><th className="num">New</th><th className="num">Updated</th><th className="num">Unchanged</th><th className="num">Errors</th></tr></thead>
                <tbody>{Object.entries(res.counts).map(([k, v]) => (
                  <tr key={k}><td>{PARTS.find((p) => p.id === k)?.label ?? k}</td><td className="num">{fmtNum(v.created)}</td><td className="num">{fmtNum(v.updated)}</td><td className="num muted">{fmtNum(v.unchanged)}</td>
                    <td className="num">{v.errors ? <b style={{ color: 'var(--red)' }}>{fmtNum(v.errors)}</b> : 0}</td></tr>
                ))}</tbody>
              </table>
            </div>
            {res.errors_total > 0 && (
              <Field label={`Errors (${fmtNum(res.errors_total)}) · fix the file and upload again`}>
                <div className="table-wrap" style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10 }}>
                  <table className="table"><tbody>{res.errors.map((x, i) => <tr key={i}><td className="nowrap">{x.sheet} · Row {x.row}</td><td className="mono">{x.field}</td><td style={{ color: 'var(--red)' }}>{x.message}</td></tr>)}</tbody></table>
                </div>
              </Field>
            )}
            {res.changes_total > 0 && (
              <Field label={`Changes (${fmtNum(res.changes_total)})`}>
                <div className="table-wrap" style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10 }}>
                  <table className="table"><tbody>{res.changes.map((x, i) => (
                    <tr key={i}><td className="nowrap">{x.sheet} · Row {x.row}</td><td><Badge tone={x.action === 'create' || x.action === 'created' ? 'green' : 'blue'}>{x.action}</Badge></td><td>{x.name}</td><td className="cell-sub">{x.fields?.join(', ')}</td></tr>
                  ))}</tbody></table>
                </div>
              </Field>
            )}
            {res.errors_total === 0 && !changes && <div className="alert ok"><CircleAlert />The file matches what is saved. Nothing to change.</div>}
          </>
        )}
      </div>
    </Modal>
  );
}
