import { explain } from '../core/helpers';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import type { ApiResult } from '../models/common';

interface ToastItem { id: number; kind: 'ok' | 'err'; text: string }
interface ToastApi {
  ok: (text: string) => void;
  err: (text: string) => void;
  /** show the backend message exactly as received (green if ok, red if not) */
  result: (r: ApiResult<unknown>) => void;
}
const Ctx = createContext<ToastApi | null>(null);
let seq = 0;
const DURATION_OK = 4500;
const DURATION_ERR = 7000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((kind: 'ok' | 'err', text: string) => {
    if (!text.trim()) return;
    const id = ++seq;
    setItems((l) => [...l.slice(-3), { id, kind, text }]);
    window.setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), kind === 'err' ? DURATION_ERR : DURATION_OK);
  }, []);
  const close = (id: number) => setItems((l) => l.filter((t) => t.id !== id));
  const api = useMemo<ToastApi>(() => ({
    ok: (t) => push('ok', t),
    err: (t) => push('err', t),
    result: (r) => push(r.ok ? 'ok' : 'err', explain(r)),
  }), [push]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`} role={t.kind === 'err' ? 'alert' : 'status'}>
            <span className="toast-icon">{t.kind === 'ok' ? <CircleCheck size={22} /> : <CircleAlert size={22} />}</span>
            <div className="toast-body">
              <b>{t.kind === 'ok' ? 'Success' : 'Something went wrong'}</b>
              <span>{t.text}</span>
            </div>
            <button className="toast-x" aria-label="Dismiss" onClick={() => close(t.id)}><X size={16} /></button>
            <i className="toast-bar" style={{ animationDuration: `${t.kind === 'err' ? DURATION_ERR : DURATION_OK}ms` }} />
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast must be used inside ToastProvider');
  return v;
}
