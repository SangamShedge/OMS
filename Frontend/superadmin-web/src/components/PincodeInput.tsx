import { useEffect, useState } from 'react';
import { CircleCheck, Loader2, MapPin } from 'lucide-react';
import * as api from '../services/api';
import type { PincodeLookup } from '../services/models';

/** Pincode box that looks the pincode up on 6 digits and hands back the result. */
export default function PincodeInput({ value, onChange, onFound, error }: {
  value: string; onChange: (v: string) => void; onFound: (r: PincodeLookup) => void; error?: boolean;
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'found' | 'missing'>('idle');
  useEffect(() => {
    if (!/^\d{6}$/.test(value)) { setState('idle'); return; }
    let live = true;
    setState('busy');
    api.pincodeLookup(value).then((r) => {
      if (!live) return;
      if (r.ok && r.data?.found) { setState('found'); onFound(r.data); } else setState('missing');
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <>
      <div className="input-wrap">
        <MapPin />
        <input className={`input ${error ? 'err' : ''}`} inputMode="numeric" maxLength={6} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
        <span className="suffix" style={{ right: 10, display: 'flex' }}>
          {state === 'busy' && <Loader2 size={16} className="spin muted" />}
          {state === 'found' && <CircleCheck size={16} color="var(--green)" />}
        </span>
      </div>
      {state === 'missing' && <span className="hint">Not in the directory. Fill the address by hand.</span>}
    </>
  );
}
