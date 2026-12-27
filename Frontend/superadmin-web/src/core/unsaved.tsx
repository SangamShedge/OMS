/**
 * Unsaved changes on settings forms.
 *  - useUnsaved(dirty): a form reports that it has changes nobody saved yet.
 *  - <LeaveGuard />: mounted once (Shell). While any form is dirty, clicking a link inside the panel asks
 *    "Leave without saving?", and closing / reloading the tab shows the browser's own warning.
 *  - useGuardedNavigate(): navigate() that asks first (for buttons that change page in code).
 *  - <UnsavedBar />: sticky bar with Discard / Save while a form has changes.
 */
import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleAlert, Save } from 'lucide-react';
import { Modal, Spinner } from '../components/ui';

const dirty = new Set<string>();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const hasUnsaved = () => dirty.size > 0;

let ask: ((go: () => void) => void) | null = null;

/** Report this form's unsaved state. Cleared automatically when the form goes away. */
export function useUnsaved(isDirty: boolean) {
  const id = useId();
  useEffect(() => {
    if (isDirty) dirty.add(id); else dirty.delete(id);
    emit();
    return () => { dirty.delete(id); emit(); };
  }, [id, isDirty]);
}

/** Run `go` now, or after the person agrees to leave unsaved changes. */
export function confirmLeave(go: () => void) {
  if (!hasUnsaved() || !ask) { go(); return; }
  ask(go);
}

export function useGuardedNavigate() {
  const nav = useNavigate();
  return (to: string) => confirmLeave(() => nav(to));
}

export function LeaveGuard() {
  const nav = useNavigate();
  const [pending, setPending] = useState<(() => void) | null>(null);
  const count = useSyncExternalStore(subscribe, () => dirty.size);

  useEffect(() => {
    ask = (go) => setPending(() => go);
    return () => { ask = null; };
  }, []);

  useEffect(() => {
    if (!count) return;
    const before = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const to = url.pathname + url.search + url.hash;
      if (to === window.location.pathname + window.location.search + window.location.hash) return;
      e.preventDefault(); e.stopPropagation();
      setPending(() => () => nav(to));
    };
    window.addEventListener('beforeunload', before);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', before); document.removeEventListener('click', click, true); };
  }, [count, nav]);

  const leave = () => { const go = pending; dirty.clear(); emit(); setPending(null); go?.(); };
  return (
    <Modal open={!!pending} onClose={() => setPending(null)} title="Leave Without Saving?" icon={<CircleAlert />} tone="amber"
      footer={<><button className="btn" onClick={() => setPending(null)}>Stay On This Page</button><button className="btn danger" onClick={leave}>Leave Without Saving</button></>}>
      <div className="confirm-text">You changed some settings on this page but did not save them. If you leave now, those changes are lost.</div>
    </Modal>
  );
}

/** Sticky bottom bar while a form has unsaved changes. Also registers the form with the leave guard. */
export function UnsavedBar({ dirty: isDirty, busy, onSave, onDiscard, saveLabel = 'Save Changes' }: {
  dirty: boolean; busy?: boolean; onSave: () => void; onDiscard: () => void; saveLabel?: string;
}) {
  useUnsaved(isDirty);
  if (!isDirty) return null;
  return (
    <div className="unsaved-bar" role="status">
      <span><CircleAlert /><span className="ub-long">You have unsaved changes</span><span className="ub-short">Unsaved changes</span></span>
      <div className="row gap-s">
        <button className="btn sm" disabled={busy} onClick={onDiscard}>Discard</button>
        <button className="btn primary sm" disabled={busy} onClick={onSave}>{busy ? <Spinner /> : <Save />}<span className="ub-long">{saveLabel}</span><span className="ub-short">Save</span></button>
      </div>
    </div>
  );
}

/** True when two form snapshots differ (numbers and numeric strings compare equal: 7 == "7"). */
export function isChanged(a: unknown, b: unknown): boolean {
  const norm = (_k: string, v: unknown) => (typeof v === 'number' ? String(v) : v == null ? '' : v);
  return JSON.stringify(a, norm) !== JSON.stringify(b, norm);
}
