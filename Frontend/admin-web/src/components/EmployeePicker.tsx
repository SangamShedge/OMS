import { useLayoutEffect, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { useApi } from '../core/useApi';
import * as svc from '../services/employees';
import type { Employee } from '../models/employees';

/**
 * Employee pickers used by attendance, leave and shift forms.
 * They load employees/list/ (the backend narrows it to what the caller may see).
 * If the caller has no employee permission the list simply cannot load and the pickers stay empty.
 */
export function useEmployees(activeOnly = true) {
  const q = useApi(() => svc.employeeList({ scope: 'all' }), []);
  const items = useMemo(() => (q.data?.items ?? []).filter((e) => !activeOnly || e.is_active), [q.data, activeOnly]);
  return { items, loading: q.loading, failed: !!q.error };
}

type EmployeeChoice = Pick<Employee, 'id' | 'full_name' | 'employee_code'>
  & Partial<Pick<Employee, 'department_ref' | 'department' | 'branch'>>
  & { detail?: string };

function normalizeSearch(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

function compactCode(text: string) {
  return text.replace(/[^\p{L}\p{N}]/gu, '');
}

function filterEmployees(items: readonly EmployeeChoice[], query: string) {
  const search = normalizeSearch(query).trim();
  if (!search) return items;

  const words = search.split(/\s+/);
  const codeQuery = compactCode(search);
  return items.flatMap((employee) => {
    const name = normalizeSearch(employee.full_name ?? '');
    const code = compactCode(normalizeSearch(employee.employee_code ?? ''));
    const matchesCode = !!codeQuery && code.includes(codeQuery);
    const matchesWords = words.every((word) => {
      const codeWord = compactCode(word);
      return name.includes(word) || (!!codeWord && code.includes(codeWord));
    });
    if (!matchesCode && !matchesWords) return [];

    const rank = code === codeQuery && matchesCode ? 0
      : name === search ? 1
      : (matchesCode && code.startsWith(codeQuery)) || name.split(/\s+/).some((word) => word.startsWith(search)) ? 2
      : 3;
    return [{ employee, rank }];
  }).sort((a, b) => a.rank - b.rank).map(({ employee }) => employee);
}

function EmployeeOptionLabel({ employee }: { employee: EmployeeChoice }) {
  const detail = [employee.department_ref?.name ?? employee.department, employee.branch?.name, employee.detail]
    .filter(Boolean).join(' · ');
  return (
    <span className="emp-option-person">
      <span className="emp-option-primary">
        <span className="emp-option-name">{employee.full_name}</span>
        {employee.employee_code && <span className="emp-option-code">{employee.employee_code}</span>}
      </span>
      {detail && <span className="muted small">{detail}</span>}
    </span>
  );
}

interface PickerProps {
  value: string;
  onChange: (value: string) => void;
  labelText?: string;
  required?: boolean;
  error?: string;
  allowEmpty?: boolean;
  placeholder?: string;
  activeOnly?: boolean;
  disabled?: boolean;
  hint?: string;
}

export function EmployeeCombobox({
  value, onChange, labelText, required, error, allowEmpty = true,
  placeholder = 'Select employee…', disabled, compact, items, loading, failed, hint,
}: PickerProps & { items: readonly EmployeeChoice[]; loading?: boolean; failed?: boolean; compact?: boolean }) {
  const id = useId();
  const listId = `${id}-employees`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const expanded = open && !disabled;
  // The list floats above the page (portal + fixed position) so a short card or a scrolling table never cuts it off.
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean; maxH: number } | null>(null);
  useLayoutEffect(() => {
    if (!expanded) { setPos(null); return undefined; }
    const place = () => {
      const r = triggerRef.current?.getBoundingClientRect(); if (!r) return;
      const width = Math.min(Math.max(r.width, 280), window.innerWidth - 16);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
      const up = below < 260 && above > below;
      setPos({ left, width, up, top: up ? r.top - 5 : r.bottom + 5, maxH: Math.max(160, Math.min(360, (up ? above : below))) });
    };
    place();
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [expanded]);
  const selected = items.find((employee) => String(employee.id) === value);
  const shown = useMemo(() => filterEmployees(items, query), [items, query]);
  const choices = allowEmpty && !query.trim() ? [...shown, null] : shown;
  const activeId = expanded && active >= 0 && active < choices.length ? `${listId}-${active}` : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  useEffect(() => { if (pos) searchRef.current?.focus(); }, [pos !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!expanded) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target) && !popRef.current?.contains(event.target)) close();
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [expanded]);

  function close(restoreFocus = false) {
    if (restoreFocus) triggerRef.current?.focus();
    setOpen(false);
    setQuery('');
    setActive(-1);
  }

  function choose(employee: EmployeeChoice | null) {
    onChange(employee ? String(employee.id) : '');
    close(true);
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (!choices.length) return;
      const down = event.key === 'ArrowDown';
      setActive((index) => index < 0 || !expanded
        ? (down ? 0 : choices.length - 1)
        : Math.min(choices.length - 1, Math.max(0, index + (down ? 1 : -1))));
    } else if (event.key === 'Enter' && expanded) {
      event.preventDefault();
      const choice = choices[active < 0 && query.trim() ? 0 : active];
      if (choice !== undefined) choose(choice);
    }
  }

  return (
    <div ref={rootRef} className={compact ? 'emp-picker emp-picker-compact' : 'field emp-picker'} onBlur={(event) => {
      const to = event.relatedTarget as Node | null;
      if (!event.currentTarget.contains(to) && !popRef.current?.contains(to)) close();
    }}>
      {labelText && <label htmlFor={id}>{labelText}{required && <span className="req"> *</span>}</label>}
      <div className="emp-picker-control">
        <button
          id={id}
          ref={triggerRef}
          type="button"
          className={`${compact ? 'select' : 'input'} emp-picker-trigger${error ? ' invalid' : ''}`}
          aria-label={labelText ? undefined : 'Employee filter'}
          aria-expanded={expanded}
          aria-haspopup="listbox"
          aria-controls={expanded ? listId : undefined}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          disabled={disabled}
          onClick={() => expanded ? close() : setOpen(true)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            setActive(event.key === 'ArrowUp' ? choices.length - 1 : 0);
            setOpen(true);
          }}
        >
          <span className={value ? undefined : 'muted'}>
            {selected ? `${selected.full_name} (${selected.employee_code})` : value ? `Employee #${value}` : placeholder}
          </span>
          <ChevronDown size={15} className="emp-picker-chevron" aria-hidden="true" />
        </button>
      </div>
      {expanded && pos && createPortal(
        <div ref={popRef} className="emp-picker-popup floating" style={{ left: pos.left, top: pos.top, width: pos.width, transform: pos.up ? 'translateY(-100%)' : undefined, ['--emp-list-h' as string]: `${pos.maxH - 60}px` }}
          onBlur={(event) => { const to = event.relatedTarget as Node | null; if (!popRef.current?.contains(to) && !rootRef.current?.contains(to)) close(); }}>
          <div className="emp-picker-search-bar">
            <div className="input-wrap has-left">
              <span className="input-icon"><Search size={15} aria-hidden="true" /></span>
              <input
                ref={searchRef}
                className="input"
                role="combobox"
                aria-label={labelText ? `Search ${labelText.toLowerCase()}` : 'Search employees'}
                aria-expanded={true}
                aria-controls={listId}
                aria-activedescendant={activeId}
                aria-autocomplete="list"
                aria-required={required || undefined}
                autoComplete="off"
                placeholder="Search name or code"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(-1);
                  if (listRef.current) listRef.current.scrollTop = 0;
                }}
                onKeyDown={keyDown}
              />
            </div>
          </div>
          <ul id={listId} role="listbox" aria-label={labelText ?? 'Employee'} ref={listRef}>
            {choices.map((employee, index) => {
              const isSelected = (employee ? String(employee.id) : '') === value;
              return (
                <li
                  id={`${listId}-${index}`}
                  key={employee?.id ?? 'empty'}
                  role="option"
                  aria-selected={isSelected}
                  className="emp-picker-option"
                  data-highlighted={index === active}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(employee)}
                >
                  {employee ? <EmployeeOptionLabel employee={employee} /> : <span>{placeholder}</span>}
                  {isSelected && <Check size={15} aria-hidden="true" />}
                </li>
              );
            })}
          </ul>
          {(loading || failed || !shown.length) && (
            <div className="emp-picker-status muted small" role="status">
              {loading ? 'Loading employees…' : failed ? 'The employee list could not be loaded.' : 'No employees found.'}
            </div>
          )}
        </div>, document.body,
      )}
      {hint && !error && <span id={`${id}-hint`} className="hint">{hint}</span>}
      {error && <span id={`${id}-error`} className="err" role="alert">{error}</span>}
    </div>
  );
}

/** One employee. The value is the employee ID as text. */
export function EmployeeSelect({ labelText = 'Employee', activeOnly = true, ...props }: PickerProps) {
  const employees = useEmployees(activeOnly);
  return <EmployeeCombobox {...props} {...employees} labelText={labelText} />;
}

/** Compact employee filter. An empty value shows all employees. */
export function EmployeeFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const employees = useEmployees(false);
  if (employees.failed) return null;
  return <EmployeeCombobox {...employees} value={value} onChange={onChange} placeholder="All employees" compact />;
}

/** Many employees with search, "select all shown" and a count. `value` is a list of ids. */
interface ChecklistProps {
  value: number[];
  onChange: (value: number[]) => void;
  error?: string;
}

export function EmployeeChecklist(props: ChecklistProps) {
  const employees = useEmployees(true);
  return <EmployeeChoiceChecklist {...props} {...employees} />;
}

export function EmployeeChoiceChecklist({
  value, onChange, error, items, loading, failed,
}: ChecklistProps & { items: readonly EmployeeChoice[]; loading?: boolean; failed?: boolean }) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => filterEmployees(items, q), [items, q]);
  const allShown = shown.length > 0 && shown.every((e) => value.includes(e.id));
  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const toggleAll = () => onChange(allShown ? value.filter((id) => !shown.some((e) => e.id === id)) : Array.from(new Set([...value, ...shown.map((e) => e.id)])));

  if (failed) return <div className="muted small">The employee list could not be loaded.</div>;
  return (
    <div className="field">
      <div className="emp-check-head">
        <div className="input-wrap has-left" >
          <span className="input-icon"><Search size={15} /></span>
          <input className="input" aria-label="Search employees" placeholder="Search name or employee code" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="btn btn-sm" onClick={toggleAll} disabled={shown.length === 0}>{allShown ? 'Clear shown' : 'Select all shown'}</button>
      </div>
      <div className="emp-check-list" role="group" aria-label="Employees">
        {loading ? <div className="emp-picker-status muted small">Loading…</div> : shown.length === 0 ? <div className="emp-picker-status muted small">No employees found.</div> : shown.map((e) => (
          <label key={e.id} className="emp-check">
            <input type="checkbox" checked={value.includes(e.id)} onChange={() => toggle(e.id)} />
            <EmployeeOptionLabel employee={e} />
          </label>
        ))}
      </div>
      <span className="hint">{value.length} selected</span>
      {error && <span className="err" role="alert">{error}</span>}
    </div>
  );
}
