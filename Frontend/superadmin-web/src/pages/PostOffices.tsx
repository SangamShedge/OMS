import { useEffect, useState } from 'react';
import { CircleAlert, MapPin, Pencil, Plus, Search, Trash2, Unlink } from 'lucide-react';
import { useLoad } from '../core/useLoad';
import { useToast } from '../components/toast';
import { Badge, Card, Confirm, Empty, Field, Loading, Modal, Spinner, Switch } from '../components/ui';
import * as api from '../services/api';
import type { District, PageInfo, PostOffice, State, Taluka } from '../services/models';

const TYPES = [{ id: 'HO', label: 'Head office' }, { id: 'PO', label: 'Sub office' }, { id: 'BO', label: 'Branch office' }];
const SIZE = 50;

/** Batch 43: every post office (about 1.6 lakh rows, always paged) with filters, add, edit and delete. */
export default function PostOffices() {
  const toast = useToast();
  const states = useLoad(() => api.stateList());
  const [stateId, setStateId] = useState<number | null>(null);
  const [districtId, setDistrictId] = useState<number | null>(null);
  const [talukaId, setTalukaId] = useState<number | null>(null);
  const [districts, setDistricts] = useState<District[]>([]);
  const [talukas, setTalukas] = useState<Taluka[]>([]);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [delivery, setDelivery] = useState('');
  const [unlinked, setUnlinked] = useState(false);
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<PostOffice | 'new' | null>(null);
  const [drop, setDrop] = useState<PostOffice | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setDistrictId(null); setDistricts([]); if (stateId) api.districtList(stateId).then((r) => setDistricts(r.data ?? [])); }, [stateId]);
  useEffect(() => { setTalukaId(null); setTalukas([]); if (districtId) api.talukaList(districtId).then((r) => setTalukas(r.data ?? [])); }, [districtId]);
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  useEffect(() => { setPage(1); }, [stateId, districtId, talukaId, search, type, delivery, unlinked]);

  const digits = /^\d+$/.test(search);
  const [info, setInfo] = useState<PageInfo | null>(null);
  const list = useLoad(async () => {
    const r = await api.officeList({
      state_id: stateId, district_id: districtId, taluka_id: talukaId, office_type: type,
      is_delivery: delivery === '' ? undefined : delivery === 'yes', unlinked: unlinked ? 'taluka' : undefined,
      ...(digits ? { pincode: search } : { search }), page, page_size: SIZE,
    });
    setInfo((r.raw.pagination as PageInfo | undefined) ?? null);
    return r;
  }, [stateId, districtId, talukaId, search, type, delivery, unlinked, page]);

  const remove = async () => {
    if (!drop) return;
    setBusy(true);
    const r = await api.officeDelete(drop.id);
    setBusy(false);
    toast(r.ok, r.message || (r.ok ? 'Deleted.' : 'Failed.'));
    if (r.ok) { setDrop(null); list.reload(); }
  };

  const from = info && info.total ? (info.page - 1) * info.page_size + 1 : 0;
  const to = info ? Math.min(info.total, info.page * info.page_size) : 0;
  return (
    <Card title="Post Offices" icon={<MapPin />} body={false}
      actions={<button className="btn primary sm" onClick={() => setEdit('new')}><Plus />Add Post Office</button>}>
      <div className="toolbar po-toolbar">
        <div className="input-wrap"><Search /><input className="input" placeholder="Pincode or office name" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" value={stateId ?? ''} onChange={(e) => setStateId(Number(e.target.value) || null)}>
          <option value="">All States</option>{(states.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
        </select>
        <select className="select" value={districtId ?? ''} disabled={!stateId} onChange={(e) => setDistrictId(Number(e.target.value) || null)}>
          <option value="">All Districts</option>{districts.map((d) => <option key={d.id} value={d.id}>{d.district_name}</option>)}
        </select>
        <select className="select" value={talukaId ?? ''} disabled={!districtId || unlinked} onChange={(e) => setTalukaId(Number(e.target.value) || null)}>
          <option value="">All Talukas</option>{talukas.map((t) => <option key={t.id} value={t.id}>{t.taluka_name}</option>)}
        </select>
        <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Any Type</option>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <select className="select" value={delivery} onChange={(e) => setDelivery(e.target.value)}>
          <option value="">Delivery Or Not</option><option value="yes">Delivery</option><option value="no">Non-delivery</option>
        </select>
        <Switch checked={unlinked} onChange={(v) => { setUnlinked(v); if (v) setTalukaId(null); }} label={<span className="row gap-s"><Unlink size={14} />Not linked to a taluka</span>} />
      </div>
      {list.error ? <div className="card-body"><div className="alert bad"><CircleAlert />{list.error}</div></div>
        : !list.data ? <Loading />
        : list.data.length === 0 ? <Empty icon={<MapPin />} title={unlinked ? 'Every post office has a taluka' : 'No post offices'} text={unlinked ? 'Nothing to clean up with these filters.' : 'Try other filters.'} />
        : (
          <div className="table-wrap" style={{ opacity: list.loading ? 0.6 : 1 }}>
            <table className="table">
              <thead><tr><th>Pincode</th><th>Post Office</th><th>Type</th><th>Taluka</th><th>District / State</th><th className="act" /></tr></thead>
              <tbody>{list.data.map((o) => (
                <tr key={o.id} className="click" onClick={() => setEdit(o)}>
                  <td className="mono">{o.pincode}</td>
                  <td><div className="cell-main">{o.office_name}</div>{o.locality && o.locality !== o.office_name && <div className="cell-sub">{o.locality}</div>}</td>
                  <td><Badge tone={o.is_delivery ? 'green' : 'grey'}>{o.office_type_label}</Badge></td>
                  <td>{o.taluka_name || <Badge tone="amber">Not linked</Badge>}</td>
                  <td><div>{o.district_name || '–'}</div><div className="cell-sub">{o.state_name}</div></td>
                  <td className="act">
                    <button className="icon-btn" title="Edit" onClick={(e) => { e.stopPropagation(); setEdit(o); }}><Pencil /></button>
                    <button className="icon-btn danger" title="Delete" onClick={(e) => { e.stopPropagation(); setDrop(o); }}><Trash2 /></button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      {info && info.total > info.page_size && (
        <div className="pager">
          <span>{from.toLocaleString('en-IN')}–{to.toLocaleString('en-IN')} of {info.total.toLocaleString('en-IN')}</span>
          <div className="btns">
            <button className="btn sm" disabled={page <= 1 || list.loading} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="btn sm" disabled={page >= info.total_pages || list.loading} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      )}
      {edit && <OfficeForm office={edit === 'new' ? null : edit} states={states.data ?? []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload(); }} />}
      <Confirm open={!!drop} onClose={() => setDrop(null)} onConfirm={remove} busy={busy} icon={<Trash2 />} title="Delete Post Office" confirmLabel="Delete"
        text={<>“{drop?.office_name}” ({drop?.pincode}) is removed from the directory for good. Saved addresses keep their text.</>} />
    </Card>
  );
}

/** Add or edit one post office. Picking a taluka sets the district and state on the server. */
function OfficeForm({ office, states, onClose, onSaved }: { office: PostOffice | null; states: State[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    pincode: office?.pincode ?? '', office_name: office?.office_name ?? '', locality: office?.locality ?? '',
    office_type: office?.office_type ?? 'BO', is_delivery: office?.is_delivery ?? true,
    head_office: office?.head_office ?? '', division: office?.division ?? '', region: office?.region ?? '', circle: office?.circle ?? '',
    latitude: office?.latitude != null ? String(office.latitude) : '', longitude: office?.longitude != null ? String(office.longitude) : '',
  });
  const [stateId, setStateId] = useState<number | null>(office?.state_id ?? null);
  const [districtId, setDistrictId] = useState<number | null>(office?.district_id ?? null);
  const [talukaId, setTalukaId] = useState<number | null>(office?.taluka_id ?? null);
  const [districts, setDistricts] = useState<District[]>([]);
  const [talukas, setTalukas] = useState<Taluka[]>([]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (stateId) api.districtList(stateId).then((r) => setDistricts(r.data ?? [])); else setDistricts([]); }, [stateId]);
  useEffect(() => { if (districtId) api.talukaList(districtId).then((r) => setTalukas(r.data ?? [])); else setTalukas([]); }, [districtId]);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const err = (k: string) => errors[k]?.[0];

  const save = async () => {
    setBusy(true); setErrors({}); setMsg('');
    const body: Record<string, unknown> = {
      ...f, latitude: f.latitude === '' ? null : Number(f.latitude), longitude: f.longitude === '' ? null : Number(f.longitude),
      // the most specific link wins on the server: taluka, then district, then state
      ...(talukaId ? { taluka_id: talukaId } : districtId ? { district_id: districtId, taluka_id: null } : stateId ? { state_id: stateId, taluka_id: null } : { taluka_id: null }),
    };
    const r = office ? await api.officeUpdate(office.id, body) : await api.officeCreate(body);
    setBusy(false);
    if (!r.ok) { setErrors(r.errors); setMsg(r.message); return; }
    const changed = (r.raw.changed as string[] | undefined) ?? [];
    toast(true, office ? (changed.length ? `Saved: ${changed.map((c) => c.replace(/_/g, ' ')).join(', ')}.` : 'Nothing changed.') : (r.message || 'Post office added.'));
    onSaved();
  };

  return (
    <Modal open wide onClose={onClose} title={office ? `Edit ${office.office_name}` : 'Add Post Office'} icon={office ? <Pencil /> : <Plus />}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !f.pincode || !f.office_name.trim()} onClick={save}>{busy && <Spinner />}{office ? 'Save' : 'Add'}</button></>}>
      {msg && <div className="alert bad" style={{ marginBottom: 14 }}><CircleAlert />{msg}</div>}
      <div className="form-grid g3">
        <Field label="Pincode" required error={err('pincode')} hint="6 digits, not starting with 0">
          <input className="input mono" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => set('pincode')(e.target.value.replace(/\D/g, ''))} autoFocus={!office} />
        </Field>
        <Field label="Office Name" required error={err('office_name')}><input className="input" value={f.office_name} onChange={(e) => set('office_name')(e.target.value)} placeholder="e.g. Kothrud S.O" /></Field>
        <Field label="Locality" error={err('locality')} hint="Empty = office name without B.O / S.O"><input className="input" value={f.locality} onChange={(e) => set('locality')(e.target.value)} /></Field>
        <Field label="Office Type" error={err('office_type')}>
          <select className="select" value={f.office_type} onChange={(e) => set('office_type')(e.target.value)}>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
        </Field>
        <Field label="Delivery"><div style={{ paddingTop: 8 }}><Switch checked={f.is_delivery} onChange={set('is_delivery')} label={f.is_delivery ? 'Delivers mail' : 'Non-delivery'} /></div></Field>
        <span />
        <div className="section-title">Location</div>
        <Field label="State" error={err('state_id')}>
          <select className="select" value={stateId ?? ''} onChange={(e) => { setStateId(Number(e.target.value) || null); setDistrictId(null); setTalukaId(null); }}>
            <option value="">Not linked</option>{states.map((s) => <option key={s.id} value={s.id}>{s.state_name}</option>)}
          </select>
        </Field>
        <Field label="District" error={err('district_id')}>
          <select className="select" value={districtId ?? ''} disabled={!stateId} onChange={(e) => { setDistrictId(Number(e.target.value) || null); setTalukaId(null); }}>
            <option value="">Not linked</option>{districts.map((d) => <option key={d.id} value={d.id}>{d.district_name}</option>)}
          </select>
        </Field>
        <Field label="Taluka" error={err('taluka_id')} hint="The district and state follow the taluka">
          <select className="select" value={talukaId ?? ''} disabled={!districtId} onChange={(e) => setTalukaId(Number(e.target.value) || null)}>
            <option value="">Not linked</option>{talukas.map((t) => <option key={t.id} value={t.id}>{t.taluka_name}</option>)}
          </select>
        </Field>
        <Field label="Latitude" error={err('latitude')}><input className="input" inputMode="decimal" value={f.latitude} onChange={(e) => set('latitude')(e.target.value)} placeholder="-90 to 90" /></Field>
        <Field label="Longitude" error={err('longitude')}><input className="input" inputMode="decimal" value={f.longitude} onChange={(e) => set('longitude')(e.target.value)} placeholder="-180 to 180" /></Field>
        <span />
        <div className="section-title">Postal Hierarchy (optional)</div>
        <Field label="Head Office" error={err('head_office')}><input className="input" value={f.head_office} onChange={(e) => set('head_office')(e.target.value)} /></Field>
        <Field label="Division" error={err('division')}><input className="input" value={f.division} onChange={(e) => set('division')(e.target.value)} /></Field>
        <Field label="Region" error={err('region')}><input className="input" value={f.region} onChange={(e) => set('region')(e.target.value)} /></Field>
        <Field label="Circle" error={err('circle')}><input className="input" value={f.circle} onChange={(e) => set('circle')(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
