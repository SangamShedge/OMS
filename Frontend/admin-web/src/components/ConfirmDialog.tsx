import { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Modal } from './Modal';

interface Opts { title: string; message: ReactNode; confirmText?: string; danger?: boolean }
type Fn = (o: Opts) => Promise<boolean>;
const Ctx = createContext<Fn | null>(null);

/** const confirm = useConfirm();  if (await confirm({title, message, danger: true})) {...} */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<Opts | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<Fn>((o) => new Promise<boolean>((resolve) => {
    resolver.current = resolve;
    setOpts(o);
  }), []);

  const close = (v: boolean) => { resolver.current?.(v); resolver.current = null; setOpts(null); };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Modal
        open={!!opts} title={opts?.title ?? ''} width={440} onClose={() => close(false)}
        footer={<>
          <button className="btn" onClick={() => close(false)}>Cancel</button>
          <button className={`btn ${opts?.danger ? 'btn-danger' : 'btn-primary'}`} data-autofocus onClick={() => close(true)}>
            {opts?.confirmText ?? 'Confirm'}
          </button>
        </>}
      >
        <div>{opts?.message}</div>
      </Modal>
    </Ctx.Provider>
  );
}

export function useConfirm(): Fn {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConfirm must be used inside ConfirmProvider');
  return v;
}

/** batch 66: for components that may render outside the provider (Modal's unsaved-changes guard). */
export function useConfirmOptional(): Fn | null {
  return useContext(Ctx);
}
