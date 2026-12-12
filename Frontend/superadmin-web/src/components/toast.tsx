import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';

interface ToastItem { id: number; ok: boolean; text: string }
const Ctx = createContext<(ok: boolean, text: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((ok: boolean, text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, ok, text }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.ok ? 'ok' : 'bad'}`}>{t.ok ? <CircleCheck /> : <CircleAlert />}<span>{t.text}</span></div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

/** toast(ok, text). */
export const useToast = () => useContext(Ctx);
