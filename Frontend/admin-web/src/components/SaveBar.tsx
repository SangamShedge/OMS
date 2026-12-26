import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, CircleDot, RotateCcw, Save } from 'lucide-react';
import { useConfirm } from './ConfirmDialog';
import { fmtDateTime } from '../core/format';

/**
 * Settings pages: know when the form differs from what is saved, warn before leaving, and show a sticky save bar.
 *
 *   const saved = useUnsaved(f);                 // f = the form state
 *   useEffect(() => { ...; setF(x); saved.reset(x); }, [data]);   // whenever the form is (re)loaded from the server
 *   <SaveBar dirty={saved.dirty} busy={busy} onSave={save} onDiscard={() => setF(saved.original)} />
 */
export function useUnsaved<T>(value: T | null | undefined) {
  const [base, setBase] = useState<string | null>(null);
  const reset = useCallback((v: T | null | undefined) => setBase(v == null ? null : JSON.stringify(v)), []);
  const dirty = value != null && base != null && JSON.stringify(value) !== base;
  const original = useMemo(() => (base == null ? null : (JSON.parse(base) as T)), [base]);
  useLeaveGuard(dirty);
  return { dirty, reset, original };
}

/**
 * While `dirty`: the browser asks before closing / reloading the tab, and clicking a link inside the app
 * (sidebar, breadcrumbs, cards) asks "Leave without saving?" first.
 */
export function useLeaveGuard(dirty: boolean, message = 'You changed some settings but have not saved them. If you leave now, those changes are lost.') {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const msgRef = useRef(message);
  msgRef.current = message;

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const to = url.pathname + url.search + url.hash;
      if (to === window.location.pathname + window.location.search + window.location.hash) return;
      e.preventDefault();
      e.stopPropagation();
      void confirm({
        title: 'Leave without saving?',
        message: msgRef.current,
        confirmText: 'Leave without saving', danger: true,
      }).then((ok) => { if (ok) { dirtyRef.current = false; navigate(to); } });
    };
    // Capture phase: runs before React Router's own link handler.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [confirm, navigate]);
}

/** A Cancel / Back button on a form: asks "Leave without saving?" first while the form has changes. */
export function useConfirmLeave(dirty: boolean, message = 'You changed this form but have not saved it. If you leave now, those changes are lost.') {
  const confirm = useConfirm();
  return useCallback(async (go: () => void) => {
    if (dirty && !(await confirm({ title: 'Leave without saving?', message, confirmText: 'Leave without saving', danger: true }))) return;
    go();
  }, [dirty, confirm, message]);
}

/**
 * Sticky bar at the bottom of a settings page.
 * Clean: a quiet "All changes saved" line. Changed: a highlighted bar that stays in view with Discard and Save.
 */
export function SaveBar({ dirty, busy, onSave, onDiscard, savedAt, saveLabel = 'Save changes' }: {
  dirty: boolean; busy?: boolean; onSave: () => void; onDiscard?: () => void; savedAt?: string | null; saveLabel?: string;
}) {
  // Show a short "Saved" tick right after a save finishes.
  const [justSaved, setJustSaved] = useState(false);
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy && !dirty) {
      setJustSaved(true);
      const t = window.setTimeout(() => setJustSaved(false), 2400);
      wasBusy.current = false;
      return () => window.clearTimeout(t);
    }
    if (busy) wasBusy.current = true;
    return undefined;
  }, [busy, dirty]);

  return (
    <div className={`save-bar ${dirty ? 'dirty' : 'clean'}`} role="region" aria-label="Save settings">
      <div className="save-bar-msg" aria-live="polite">
        {dirty
          ? <><CircleDot size={16} aria-hidden="true" className="save-bar-dot" /><span><b>You have unsaved changes.</b><span className="save-bar-sub"> Save them to apply.</span></span></>
          : <><CheckCircle2 size={16} aria-hidden="true" className={`save-bar-ok ${justSaved ? 'pop' : ''}`} /><span>{justSaved ? 'Saved' : 'All changes saved'}{savedAt ? <span className="save-bar-sub"> · Last saved {fmtDateTime(savedAt)}</span> : null}</span></>}
      </div>
      {dirty && (
        <div className="save-bar-actions">
          {onDiscard && <button type="button" className="btn" disabled={busy} onClick={onDiscard}><RotateCcw size={15} aria-hidden="true" /> Discard</button>}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={onSave}><Save size={15} aria-hidden="true" /> {busy ? 'Saving…' : saveLabel}</button>
        </div>
      )}
    </div>
  );
}
