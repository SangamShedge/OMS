import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Building2, Check } from 'lucide-react';
import { useAuth } from '../core/auth';
import { Avatar } from './Avatar';
import { useToast } from './Toast';

export function OrganizationSwitcher() {
  const { org, profile, organizations, selectOrganization } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const menuId = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const activeId = profile?.organization?.id;
  const name = org?.organization_name ?? profile?.organization?.name;

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  async function switchTo(id: number) {
    if (pending !== null || id === activeId) return;
    setPending(id);
    const error = await selectOrganization(id);
    setPending(null);
    if (error) {
      toast.err(error);
      return;
    }
    navigate('/dashboard', { replace: true });
  }

  if (!name) return null;
  return (
    <div className="topbar-organization" ref={anchor}>
      <NavLink to="/organization" end className="org-chip" title={name} onClick={() => setOpen(false)}>
        <span className="org-chip-icon" aria-hidden="true"><Building2 size={16} /></span>
        <span className="org-chip-name">{name}</span>
      </NavLink>
      {organizations.length > 1 && (
        <button type="button" className="org-switch-btn" ref={trigger} title="Switch organization" aria-label="Switch organization"
          aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen((value) => !value)}>
          <ArrowLeftRight size={16} aria-hidden="true" />
        </button>
      )}
      {open && organizations.length > 1 && (
        <div className="menu org-switch-menu" id={menuId} role="group" aria-label="Available organizations" aria-busy={pending !== null}>
          {organizations.map((item) => (
            <button type="button" key={item.id} aria-current={item.id === activeId ? 'true' : undefined}
              disabled={pending !== null || item.id === activeId} onClick={() => void switchTo(item.id)}>
              <Avatar name={item.organization_name} src={item.logo} size={30} />
              <span className="org-switch-name">{item.organization_name}</span>
              {item.id === activeId && <Check size={16} aria-label="Current organization" />}
              {pending === item.id && <span className="small muted">Opening…</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
