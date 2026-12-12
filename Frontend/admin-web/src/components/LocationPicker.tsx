import { useEffect, useId, useRef, useState } from 'react';
import * as loc from '../services/location';
import { CheckCircle2, List, Loader2, MapPin, PencilLine, Search, X } from 'lucide-react';
import type { DistrictItem, LocationValue, PincodeHit, PincodeInfo, StateItem, TalukaItem } from '../models/location';
import { SelectField, TextField } from './Field';

const same = (a: string, b?: string | null) => !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.map((x) => (x ?? '').trim()).filter(Boolean))];

/**
 * State -> district -> taluka. ONE component for every address form.
 *  - Branch / organization submit ids          (read stateId)
 *  - Employee / client / vendor submit TEXT     (read stateName / districtName / talukaName)
 * Editing a saved record: pass the saved text in initial*. It is matched by name
 * (case-insensitive). An old free-text value that does not match is shown as
 * "Current: <text>" until the user picks again; it is never dropped silently.
 * Districts load only after a state is chosen, talukas only after a district.
 *
 * Pincode (batch 35/36): pass `pincode` and the picker shows a Pincode box FIRST.
 *  - 3 to 5 digits: suggestions from pincode/search (pick one to fill everything)
 *  - 6 digits: pincode/lookup fills state / district / taluka (all still editable)
 *  - "Search by area": type a village / area name instead of the pincode
 *  - unknown pincode: the fields stay open for manual entry
 * `onPincodeInfo` gets the full lookup (cities, localities, lat/long) so a form can fill a City box.
 *
 * allowTyping (forms that store TEXT): district / taluka get "Not in the list? Type it",
 * with suggestions from the pincode lookup. A saved name that is not in the list opens typed.
 */
export function LocationPicker({
  levels = 3, stateLabel = 'State', stateInfo, initialStateId, initialState, initialDistrict, initialTaluka, required = {}, disabled, errors = {}, onChange,
  pincode, onPincodeInfo, allowTyping = false, lockState = false, stateHint,
}: {
  levels?: 1 | 2 | 3;
  stateLabel?: string;
  stateInfo?: string;
  initialStateId?: number | null;
  initialState?: string | null;
  initialDistrict?: string | null;
  initialTaluka?: string | null;
  required?: { state?: boolean; district?: boolean; taluka?: boolean };
  disabled?: boolean;
  errors?: { state?: string; district?: string; taluka?: string };
  onChange: (v: LocationValue) => void;
  pincode?: { value: string; onChange: (v: string) => void; error?: string; required?: boolean };
  onPincodeInfo?: (info: PincodeInfo) => void;
  allowTyping?: boolean;
  /** state comes from elsewhere (e.g. the applicant's address): shown, not changeable here */
  lockState?: boolean;
  stateHint?: string;
}) {
  const [states, setStates] = useState<StateItem[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [talukas, setTalukas] = useState<TalukaItem[]>([]);
  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [talukaId, setTalukaId] = useState('');
  // typed names (allowTyping): null = dropdown mode
  const [typedD, setTypedD] = useState<string | null>(null);
  const [typedT, setTypedT] = useState<string | null>(null);
  const [oldState, setOldState] = useState<string | null>(null);
  const [oldDistrict, setOldDistrict] = useState<string | null>(null);
  const [oldTaluka, setOldTaluka] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [info, setInfo] = useState<PincodeInfo | null>(null);
  const requestVersion = useRef(0);
  const cb = useRef(onChange);
  cb.current = onChange;
  const infoCb = useRef(onPincodeInfo);
  infoCb.current = onPincodeInfo;
  // a saved pincode is not looked up again when editing; only a newly typed one is
  const lastPin = useRef(pincode?.value ?? '');
  const [pin, setPin] = useState<{ state: 'idle' | 'busy' | 'found' | 'missing' | 'error'; note?: string }>({ state: 'idle' });
  // type-ahead
  const [hits, setHits] = useState<PincodeHit[]>([]);
  const [hitsFor, setHitsFor] = useState<'pin' | 'area' | null>(null);
  const [searching, setSearching] = useState(false);
  const [areaMode, setAreaMode] = useState(false);
  const [area, setArea] = useState('');
  const searchSeq = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const listId = useId();

  function emit(s: string, d: string, t: string, S = states, D = districts, T = talukas, tD: string | null = typedD, tT: string | null = typedT) {
    const st = S.find((x) => String(x.id) === s);
    const di = tD === null ? D.find((x) => String(x.id) === d) : undefined;
    const ta = tT === null && tD === null ? T.find((x) => String(x.id) === t) : undefined;
    cb.current({
      stateId: st?.id ?? null, stateName: st?.state_name ?? null,
      districtId: di?.id ?? null, districtName: tD !== null ? (tD.trim() || null) : di?.district_name ?? null,
      talukaId: ta?.id ?? null, talukaName: tT !== null ? (tT.trim() || null) : ta?.taluka_name ?? null,
    });
  }

  // initial load (matches saved text back to the lists)
  useEffect(() => {
    let dead = false;
    const version = requestVersion.current;
    (async () => {
      const r = await loc.states();
      if (dead || version !== requestVersion.current) return;
      if (!r.ok) { setLoadError(r.message); return; }
      const S = r.data ?? [];
      setStates(S);
      let st: StateItem | undefined;
      if (initialStateId != null) st = S.find((x) => x.id === initialStateId);
      else if (initialState?.trim()) {
        st = S.find((x) => same(x.state_name, initialState));
        if (!st) setOldState(initialState);
      }
      if (!st) { setOldDistrict(initialDistrict ?? null); setOldTaluka(initialTaluka ?? null); return; }
      setStateId(String(st.id));
      if (levels < 2) return;
      const dr = await loc.districts(st.id);
      if (dead || version !== requestVersion.current) return;
      const D = dr.ok ? dr.data ?? [] : [];
      setDistricts(D);
      if (!initialDistrict?.trim()) return;
      const di = D.find((x) => same(x.district_name, initialDistrict));
      if (!di) {
        if (allowTyping) { setTypedD(initialDistrict); if (levels >= 3) setTypedT(initialTaluka ?? ''); }
        else { setOldDistrict(initialDistrict); setOldTaluka(initialTaluka ?? null); }
        return;
      }
      setDistrictId(String(di.id));
      if (levels < 3) return;
      const tr = await loc.talukas(di.id);
      if (dead || version !== requestVersion.current) return;
      const T = tr.ok ? tr.data ?? [] : [];
      setTalukas(T);
      if (!initialTaluka?.trim()) return;
      const ta = T.find((x) => same(x.taluka_name, initialTaluka));
      if (ta) setTalukaId(String(ta.id)); else if (allowTyping) setTypedT(initialTaluka); else setOldTaluka(initialTaluka);
    })();
    return () => { dead = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function pickState(v: string) {
    const version = ++requestVersion.current;
    setStateId(v); setDistrictId(''); setTalukaId(''); setDistricts([]); setTalukas([]);
    setOldState(null); setOldDistrict(null); setOldTaluka(null);
    const tD = typedD !== null ? '' : null; const tT = typedT !== null ? '' : null;
    setTypedD(tD); setTypedT(tT);
    emit(v, '', '', states, [], [], tD, tT);
    if (v && levels >= 2) {
      const r = await loc.districts(Number(v));
      if (version !== requestVersion.current) return;
      setDistricts(r.ok ? r.data ?? [] : []);
    }
  }
  async function pickDistrict(v: string) {
    const version = ++requestVersion.current;
    setDistrictId(v); setTalukaId(''); setTalukas([]); setOldDistrict(null); setOldTaluka(null); setTypedT(null);
    emit(stateId, v, '', states, districts, [], null, null);
    if (v && levels >= 3) {
      const r = await loc.talukas(Number(v));
      if (version !== requestVersion.current) return;
      setTalukas(r.ok ? r.data ?? [] : []);
    }
  }
  function pickTaluka(v: string) {
    setTalukaId(v); setOldTaluka(null);
    emit(stateId, districtId, v, states, districts, talukas, null, null);
  }

  // ---- manual typing ----
  function typeDistrict(v: string) { setTypedD(v); emit(stateId, '', '', states, districts, talukas, v, typedT ?? ''); if (typedT === null) setTypedT(''); }
  function typeTaluka(v: string) { setTypedT(v); emit(stateId, districtId, '', states, districts, talukas, typedD, v); }
  // start from what is picked now (or the saved text), so switching to typing never loses it
  const curD = () => districts.find((x) => String(x.id) === districtId)?.district_name ?? oldDistrict ?? '';
  const curT = () => talukas.find((x) => String(x.id) === talukaId)?.taluka_name ?? oldTaluka ?? '';
  function startTypingDistrict() { const d = curD(); const t = levels >= 3 ? curT() : null; setTypedD(d); setDistrictId(''); setOldDistrict(null); if (levels >= 3) { setTypedT(t); setTalukaId(''); setOldTaluka(null); } emit(stateId, '', '', states, districts, talukas, d, t); }
  function startTypingTaluka() { const t = curT(); setTypedT(t); setTalukaId(''); setOldTaluka(null); emit(stateId, districtId, '', states, districts, talukas, typedD, t); }
  function backToListDistrict() { setTypedD(null); setTypedT(null); emit(stateId, '', '', states, districts, talukas, null, null); }
  function backToListTaluka() { setTypedT(null); emit(stateId, districtId, '', states, districts, talukas, typedD, null); }

  // ---- pincode ----
  function runSearch(term: string, kind: 'pin' | 'area') {
    window.clearTimeout(timer.current);
    const seq = ++searchSeq.current;
    if (term.trim().length < 3) { setHits([]); setHitsFor(null); setSearching(false); return; }
    setSearching(true);
    timer.current = window.setTimeout(async () => {
      const r = await loc.pincodeSearch(term.trim(), 8);
      if (seq !== searchSeq.current) return;
      setSearching(false);
      setHits(r.ok ? r.data ?? [] : []); setHitsFor(kind);
    }, 300);
  }
  function closeHits() { window.clearTimeout(timer.current); searchSeq.current++; setHits([]); setHitsFor(null); setSearching(false); }

  function typePin(v: string) {
    pincode?.onChange(v);
    if (v.length < 6) {
      lastPin.current = v; setPin({ state: 'idle' });
      runSearch(v, 'pin');
      return;
    }
    closeHits();
    if (/^[1-9]\d{5}$/.test(v) && v !== lastPin.current) { lastPin.current = v; void applyPin(v); }
  }
  function choose(h: PincodeHit) {
    closeHits(); setAreaMode(false); setArea('');
    pincode?.onChange(h.pincode);
    lastPin.current = h.pincode;
    void applyPin(h.pincode, h);
  }

  async function applyPin(code: string, hit?: PincodeHit) {
    const version = ++requestVersion.current;
    const stale = () => version !== requestVersion.current;
    setPin({ state: 'busy' });
    const r = await loc.pincode(code);
    if (stale()) return;
    if (!r.ok || !r.data) { setPin({ state: 'error', note: r.message || 'Could not look up the pincode. Please fill the address yourself.' }); return; }
    const data = r.data;
    setInfo(data);
    infoCb.current?.(data);
    if (!data.found) { setPin({ state: 'missing', note: 'Pincode not in our list. Please pick the state and type the rest.' }); return; }
    let S = states;
    if (!S.length) { const sr = await loc.states(); if (stale()) return; S = sr.ok ? sr.data ?? [] : []; setStates(S); }
    const st = S.find((x) => x.id === data.state_id) ?? S.find((x) => same(x.state_name, data.state));
    if (!st) { setPin({ state: 'missing', note: `${data.state ?? 'This state'} is not in the list. Please pick it yourself.` }); return; }
    setStateId(String(st.id)); setOldState(null); setOldDistrict(null); setOldTaluka(null);
    let D: DistrictItem[] = []; let di: DistrictItem | undefined;
    let T: TalukaItem[] = []; let ta: TalukaItem | undefined;
    if (levels >= 2) {
      const dr = await loc.districts(st.id);
      if (stale()) return;
      D = dr.ok ? dr.data ?? [] : [];
      const wantD = hit?.district_id ?? data.district_id;
      di = D.find((x) => x.id === wantD) ?? D.find((x) => same(x.district_name, hit?.district ?? data.district));
      if (levels >= 3 && di) {
        const tr = await loc.talukas(di.id);
        if (stale()) return;
        T = tr.ok ? tr.data ?? [] : [];
        const ids = [hit?.taluka_id, ...(data.taluka_options ?? []).filter((o) => o.district_id === di!.id).map((o) => o.id)];
        ta = ids.map((id) => T.find((x) => x.id === id)).find(Boolean)
          ?? [hit?.taluka, ...(data.talukas ?? [])].map((n) => T.find((x) => same(x.taluka_name, n))).find(Boolean);
      }
    }
    const tD = !di && allowTyping && levels >= 2 ? (data.district ?? '') : null;
    const tT = levels >= 3 && !ta && allowTyping ? (hit?.taluka ?? data.talukas?.[0] ?? '') : null;
    setDistricts(D); setTalukas(T); setTypedD(tD); setTypedT(tT);
    setDistrictId(di ? String(di.id) : ''); setTalukaId(ta ? String(ta.id) : '');
    emit(String(st.id), di ? String(di.id) : '', ta ? String(ta.id) : '', S, D, T, tD, tT);
    const where = [levels >= 2 ? di?.district_name ?? tD : null, st.state_name].filter(Boolean).join(', ');
    const several = levels >= 3 && !hit && (data.taluka_options?.length ?? data.talukas?.length ?? 0) > 1;
    setPin({ state: 'found', note: `Filled ${where}.${several ? ' This pincode covers more than one taluka, so please check it.' : ' You can still change anything.'}` });
  }

  const hitList = (kind: 'pin' | 'area') => hitsFor === kind && (
    <ul className="pin-suggest" id={listId} role="listbox">
      {hits.length === 0 && <li className="pin-suggest-empty">No match. {kind === 'pin' ? 'Check the digits, or search by area.' : 'Try another spelling, or fill the address yourself.'}</li>}
      {hits.map((h, i) => (
        <li key={`${h.pincode}-${h.locality}-${i}`} role="option" aria-selected={false}>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h)}>
            <b>{h.pincode}</b>
            <span><span className="pin-suggest-place">{h.locality}</span><span className="pin-suggest-sub">{[h.taluka, h.district, h.state].filter(Boolean).join(', ')}</span></span>
          </button>
        </li>
      ))}
    </ul>
  );

  const pinField = pincode && (
    <div className="pin-wrap">
      {!areaMode ? <>
        <TextField label="Pincode" kind="digits" maxLength={6} value={pincode.value} onChange={typePin} disabled={disabled}
          required={pincode.required} error={pincode.error} placeholder="6-digit pincode"
          onBlur={() => window.setTimeout(closeHits, 150)} onEnter={() => { if (hits[0] && hitsFor === 'pin') choose(hits[0]); }}
          hint={pin.note ?? 'Type the pincode and we fill the rest. Pick from the list after 3 digits.'}
          right={pin.state === 'busy' || searching ? <span className="pin-adorn"><Loader2 size={16} className="spin" /></span>
            : pin.state === 'found' ? <span className="pin-adorn ok"><CheckCircle2 size={16} /></span> : undefined} />
        {hitList('pin')}
        {!disabled && <button type="button" className="pin-link" onClick={() => { setAreaMode(true); closeHits(); }}><Search size={13} /> Don’t know the pincode? Search by area</button>}
      </> : <>
        <TextField label="Area, village or town" value={area} onChange={(v) => { setArea(v); runSearch(v, 'area'); }} disabled={disabled} autoFocus
          placeholder="e.g. Kothrud, Mosam" left={<MapPin size={16} />} onBlur={() => window.setTimeout(closeHits, 150)}
          onEnter={() => { if (hits[0] && hitsFor === 'area') choose(hits[0]); }}
          hint="Type 3 or more letters and pick the right place."
          right={searching ? <span className="pin-adorn"><Loader2 size={16} className="spin" /></span> : undefined} />
        {hitList('area')}
        <button type="button" className="pin-link" onClick={() => { setAreaMode(false); setArea(''); closeHits(); }}><X size={13} /> Type the pincode instead</button>
      </>}
    </div>
  );

  if (loadError) return <div className="banner error">{loadError}</div>;
  const cur = (t: string | null) => t && <span className="hint" style={{ color: 'var(--warn)' }}>Current: {t}. Please pick again.</span>;
  const suggestD = uniq([info?.district, ...(info?.districts ?? [])]);
  const suggestT = uniq([...(info?.talukas ?? []), ...(info?.cities ?? []), ...(info?.localities ?? [])]).slice(0, 40);
  // small icon at the right of the label: type the name by hand / go back to the list
  const toggle = (typing: boolean, run: () => void, what: string) => allowTyping && !disabled && (
    <button type="button" className="loc-toggle" onClick={run} title={typing ? `Pick the ${what} from the list` : `Not in the list? Type the ${what}`}
      aria-label={typing ? `Pick the ${what} from the list` : `Type the ${what} yourself`}>
      {typing ? <List size={14} /> : <PencilLine size={14} />}
    </button>
  );

  return (
    <>
      {pinField}
      <div>
        <SelectField label={stateLabel} info={stateInfo} value={stateId} onChange={pickState} disabled={disabled || lockState} required={required.state}
          error={errors.state} hint={stateHint} options={states.map((s) => ({ value: String(s.id), label: s.state_name }))} />
        {!stateId && cur(oldState)}
      </div>
      {levels >= 2 && (typedD === null ? (
        <div className="loc-field">
          <SelectField label="District" placeholder={stateId ? 'Select district…' : 'Choose state first'} value={districtId} onChange={pickDistrict} disabled={disabled || !stateId} required={required.district}
            error={errors.district} options={districts.map((d) => ({ value: String(d.id), label: d.district_name }))} />
          {!districtId && cur(oldDistrict)}
          {(stateId || lockState) && toggle(false, startTypingDistrict, 'district')}
        </div>
      ) : (
        <div className="loc-field">
          <DatalistField label="District" value={typedD} onChange={typeDistrict} options={suggestD} disabled={disabled} required={required.district} error={errors.district} placeholder="Type the district" />
          {toggle(true, backToListDistrict, 'district')}
        </div>
      ))}
      {levels >= 3 && (typedT === null ? (
        <div className="loc-field">
          <SelectField label="Taluka" placeholder={districtId ? 'Select taluka…' : 'Choose district first'} value={talukaId} onChange={pickTaluka} disabled={disabled || !districtId} required={required.taluka}
            error={errors.taluka} options={talukas.map((t) => ({ value: String(t.id), label: t.taluka_name }))} />
          {!talukaId && cur(oldTaluka)}
          {(districtId || lockState) && toggle(false, startTypingTaluka, 'taluka')}
        </div>
      ) : (
        <div className="loc-field">
          <DatalistField label="Taluka / City" value={typedT} onChange={typeTaluka} options={suggestT} disabled={disabled} required={required.taluka} error={errors.taluka} placeholder="Type the taluka, town or village" />
          {typedD === null && districtId && toggle(true, backToListTaluka, 'taluka')}
        </div>
      ))}
    </>
  );
}

/** Free text with browser suggestions (names from the pincode lookup). */
function DatalistField({ label, value, onChange, options, disabled, required, error, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; options: string[]; disabled?: boolean; required?: boolean; error?: string; placeholder?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required && <span className="req"> *</span>}</label>
      <input id={id} className={`input ${error ? 'invalid' : ''}`} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
        list={options.length ? listId : undefined} placeholder={placeholder} maxLength={100} aria-invalid={!!error} />
      {options.length > 0 && <datalist id={listId}>{options.map((o) => <option key={o} value={o} />)}</datalist>}
      {error ? <span className="err" role="alert">{error}</span> : <span className="hint">Typed by hand, so check the spelling.</span>}
    </div>
  );
}
