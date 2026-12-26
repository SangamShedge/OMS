import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent, WheelEvent as RWheelEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight, ChevronUp, ChevronsDownUp, ChevronsUpDown, Crosshair, ExternalLink, Mail, Maximize, Minus, Pencil, Phone, Plus, RefreshCw, RotateCcw, Search, UserX, Users, X } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { Avatar } from '../../components/Avatar';
import { EmployeeSelect } from '../../components/EmployeePicker';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { encodeId } from '../../core/idcode';
import { explain } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import * as oc from '../../services/orgchart';
import type { OrgCard, OrgNode, Today } from '../../services/orgchart';
import { empBulkTransfer } from '../../services/batch53';
import { useRefs } from '../../components/useRefs';
import { FilterSelect } from '../../components/FilterBar';
import './orgchart.css';

const TODAY: Record<string, { label: string; cls: string }> = {
  PRESENT: { label: 'Present', cls: 'green' }, HALF_DAY: { label: 'Half day', cls: 'amber' }, LATE: { label: 'Late', cls: 'amber' },
  ON_LEAVE: { label: 'On leave', cls: 'blue' }, NOT_IN: { label: 'Not in yet', cls: 'grey' }, ABSENT: { label: 'Absent', cls: 'red' },
};
const BIG_TEAM = 8;
const todayOf = (t: Today) => (t ? TODAY[t] ?? { label: t.replace(/_/g, ' ').toLowerCase(), cls: 'grey' } : null);

/** Batch 62: People › Team structure. Tree of who reports to whom, with today's status, "No manager set" and "Reporting loops". */
export default function OrgChart() {
  const refs = useRefs();
  const [branchId, setBranchId] = useState('');
  const [deptId, setDeptId] = useState('');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = window.setTimeout(() => setTerm(search.trim()), 400); return () => window.clearTimeout(t); }, [search]);
  const filter = useMemo(() => ({ branch_id: branchId, department_id: deptId, search: term }), [branchId, deptId, term]);
  const q = useApi(() => oc.orgChart(2, filter), [filter]);
  const [extra, setExtra] = useState<Record<number, OrgNode[]>>({});
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [card, setCard] = useState<number | null>(null);
  const [focusId, setFocusId] = useState<number | null>(null);
  const data = q.data;

  useEffect(() => {
    // first two levels open by default
    if (!data) return;
    const ids = new Set<number>();
    data.roots.forEach((r) => { ids.add(r.id); });
    if (data.me) ids.add(data.me);
    // filtered views and small companies come fully opened: open every node that brought its team
    const walk = (n: OrgNode) => { if (n.children?.length) { ids.add(n.id); n.children.forEach(walk); } };
    if (data.filtered || data.total <= 300) data.roots.forEach(walk);
    setOpen(ids); setExtra({});
  }, [data]);

  const kidsOf = useCallback((n: OrgNode) => extra[n.id] ?? n.children ?? [], [extra]);
  async function toggle(n: OrgNode) {
    const next = new Set(open);
    if (next.has(n.id)) { next.delete(n.id); setOpen(next); return; }
    next.add(n.id); setOpen(next);
    if (n.direct_count > (kidsOf(n).length) && !extra[n.id]) {
      const r = await oc.orgChartChildren(n.id, 1, filter);
      if (r.ok && r.data) setExtra((x) => ({ ...x, [n.id]: r.data!.children }));
    }
  }

  async function ensureKids(n: OrgNode, loaded: Record<number, OrgNode[]>): Promise<OrgNode[]> {
    const have = loaded[n.id] ?? n.children ?? [];
    if (have.length >= n.direct_count) return have;
    const r = await oc.orgChartChildren(n.id, 1, filter);
    const kids = r.ok && r.data ? r.data.children : have;
    loaded[n.id] = kids;
    return kids;
  }
  /** Open the next level everywhere it is visible now. */
  async function expandLevel() {
    if (!data) return;
    const loaded = { ...extra }; const next = new Set(open); const todo: OrgNode[] = [];
    const walk = (n: OrgNode) => { if (!n.direct_count) return; if (next.has(n.id)) (loaded[n.id] ?? n.children ?? []).forEach(walk); else todo.push(n); };
    data.roots.forEach(walk);
    for (let i = 0; i < todo.length; i += 8) await Promise.all(todo.slice(i, i + 8).map((n) => ensureKids(n, loaded)));
    todo.forEach((n) => next.add(n.id));
    setExtra(loaded); setOpen(next);
  }
  const collapseAll = () => setOpen(new Set());
  /** Open the path down to one person, then centre and highlight them. */
  async function locate(id: number, chainNearestFirst: number[]) {
    if (!data) return;
    const loaded = { ...extra }; const next = new Set(open);
    const path = [...chainNearestFirst].reverse();
    const find = (list: OrgNode[], pid: number): OrgNode | undefined => list.find((x) => x.id === pid);
    let level: OrgNode[] = data.roots;
    for (const pid of path) {
      const node = find(level, pid); if (!node) break;
      next.add(node.id); level = await ensureKids(node, loaded);
    }
    setExtra(loaded); setOpen(next); setCard(null);
    setFocusId(id);
  }

  // batch 63d: the server filters (branch, department, search); people outside the filter are only context -> dimmed
  const filtered = !!data?.filtered;
  const inFilter = useCallback((n: OrgNode) => n.in_filter !== false, []);
  const clearFilters = () => { setBranchId(''); setDeptId(''); setSearch(''); setTerm(''); };

  const SCOPE: Record<string, string> = { BRANCH: 'Your branch', DEPARTMENT: 'Your department', LINE_AND_PEERS: 'Your line and peers', MY_LINE: 'Your reporting line', team: 'You and the people who report to you', self: 'You and the people above you' };
  const subtitle = data ? (filtered ? 'Showing the people that match, with their managers' : data.scope === 'all' || data.scope === 'COMPANY' ? `${data.total} ${data.total === 1 ? 'person' : 'people'} in the company` : SCOPE[data.scope] ?? '') : undefined;

  return (
    <div className="page orgchart-page">
      <PageHeader title="Team structure" subtitle={subtitle ? `Who reports to whom · ${subtitle}` : "Who reports to whom"}
        actions={<button className="btn" onClick={q.reload}><RefreshCw size={16} /> Refresh</button>} />
      <div className="oc-legend" aria-label="Status colours">
        {['PRESENT', 'HALF_DAY', 'ON_LEAVE', 'NOT_IN', 'ABSENT'].map((k) => <span key={k}><i className={`oc-dot ${TODAY[k].cls}`} />{TODAY[k].label}</span>)}
      </div>
      <Async loading={q.loading} error={q.error} hasData={!!data} onRetry={q.retry}>
        {data && <div className="stack">
          {data.loops.length > 0 && (
            <Card className="oc-loops">
              <h3><AlertTriangle size={16} /> Reporting loops</h3>
              <p className="small">These people report to each other in a circle, so they are left out of the tree. Change one manager to fix it.</p>
              {data.loops.map((loop, i) => (
                <div key={i} className="oc-loop">
                  {loop.map((n, j) => <span key={n.id}><button type="button" className="link-btn" onClick={() => setCard(n.id)}>{n.name}</button>{j < loop.length - 1 ? ' → ' : ` → ${loop[0].name}`}</span>)}
                  <FixLink id={loop[0].id} />
                </div>
              ))}
            </Card>
          )}
          <Card flush>
            <div className="oc-toolbar">
              <div className="oc-search"><Search size={15} aria-hidden="true" /><input aria-label="Find a person" placeholder="Name, employee code or designation" value={search} onChange={(e) => setSearch(e.target.value)} />{search && <button type="button" aria-label="Clear" onClick={() => { setSearch(''); setTerm(''); }}><X size={14} /></button>}</div>
              <FilterSelect value={branchId} onChange={setBranchId} options={refs.branches} placeholder="All branches" />
              <FilterSelect value={deptId} onChange={setDeptId} options={refs.departments} placeholder="All departments" />
              {filtered
                ? <span className="oc-found"><b>{data.matched ?? 0}</b> found · faded cards are their managers <button type="button" className="link-btn" onClick={clearFilters}>Clear</button></span>
                : <span className="small muted">Click a person for details. Drag to move, Ctrl + scroll to zoom.</span>}
            </div>
            {data.roots.length === 0 && <p className="muted" style={{ padding: 16 }}>{filtered ? 'Nobody matches. Try another name or clear the filters.' : "No reporting lines yet. Set each employee's manager (Reports to) on their profile."}</p>}
            {data.roots.length > 0 && (
              <ZoomCanvas key={`${branchId}|${deptId}|${term}`} focusId={focusId} onFocused={() => setFocusId(null)} onExpand={() => void expandLevel()} onCollapse={collapseAll}>
                <ul className="oc-tree" role="tree" aria-label="Team structure">
                  {data.roots.map((r) => (
                    <Branch key={r.id} n={r} open={open} kidsOf={kidsOf} onToggle={toggle} onPick={setCard} me={data.me}
                      visible={null} highlight={filtered ? inFilter : null} />
                  ))}
                </ul>
              </ZoomCanvas>
            )}
          </Card>
          {data.unassigned.length > 0 && (
            <Card>
              <h3><UserX size={16} style={{ verticalAlign: -3 }} /> No manager set <span className="muted small">({data.unassigned.length})</span></h3>
              <p className="small muted">They report to nobody and nobody reports to them.</p>
              <div className="oc-grid">{data.unassigned.map((n) => <PersonCard key={n.id} n={n} onPick={setCard} me={data.me} />)}</div>
            </Card>
          )}
        </div>}
      </Async>
      <PersonDialog id={card} onClose={() => setCard(null)} onChanged={() => { setCard(null); q.reload(); }} onPick={setCard} onLocate={(id, chain) => void locate(id, chain)} />
    </div>
  );
}

function FixLink({ id }: { id: number }) {
  const nav = useNavigate(); const { can } = useAuth();
  if (!can('employee.update')) return null;
  return <button type="button" className="btn btn-sm" style={{ marginLeft: 10 }} onClick={() => nav(`/employees/${encodeId(id)}/edit`)}>Fix</button>;
}

function Branch({ n, open, kidsOf, onToggle, onPick, me, visible, highlight }: {
  n: OrgNode; open: Set<number>; kidsOf: (n: OrgNode) => OrgNode[]; onToggle: (n: OrgNode) => void; onPick: (id: number) => void;
  me: number | null; visible: Set<number> | null; highlight: ((n: OrgNode) => boolean) | null;
}) {
  if (visible && !visible.has(n.id)) return null;
  const kids = kidsOf(n).filter((c) => !visible || visible.has(c.id));
  const isOpen = open.has(n.id) || !!visible;
  const showKids = isOpen && kids.length > 0;
  const big = kids.length > BIG_TEAM;
  return (
    <li role="treeitem" aria-expanded={n.direct_count ? isOpen : undefined} aria-selected={false} className={big && showKids ? 'has-grid' : ''}>
      <div className="oc-node" data-id={n.id}>
        <PersonCard n={n} onPick={onPick} me={me} dim={!!highlight && !highlight(n)} />
        {n.direct_count > 0 && (
          <button type="button" className={`oc-toggle ${isOpen ? 'open' : ''}`} onClick={() => onToggle(n)}
            aria-label={isOpen ? `Hide ${n.name}'s team` : `Show ${n.name}'s team (${n.direct_count})`}>
            {isOpen ? <ChevronUp size={13} /> : <><Users size={12} /> {n.direct_count}</>}
          </button>
        )}
      </div>
      {showKids && !big && (
        <ul role="group">
          {kids.map((c) => <Branch key={c.id} n={c} open={open} kidsOf={kidsOf} onToggle={onToggle} onPick={onPick} me={me} visible={visible} highlight={highlight} />)}
        </ul>
      )}
      {showKids && big && (
        <div className="oc-bigteam" role="group" aria-label={`${n.name}'s team (${kids.length})`}>
          <div className="oc-bigteam-head">{n.name.split(' ')[0]}'s team · {kids.length} people</div>
          <ul className="oc-bigteam-grid">
            {kids.map((c) => (
              <li key={c.id} className={open.has(c.id) && kidsOf(c).length ? 'wide' : ''}>
                <ul className="oc-tree oc-subtree"><Branch n={c} open={open} kidsOf={kidsOf} onToggle={onToggle} onPick={onPick} me={me} visible={visible} highlight={highlight} /></ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

function PersonCard({ n, onPick, me, dim }: { n: OrgNode; onPick: (id: number) => void; me: number | null; dim?: boolean }) {
  const t = todayOf(n.today);
  return (
    <button type="button" className={`oc-card ${n.id === me ? 'me' : ''} ${dim ? 'dim' : ''}`} onClick={() => onPick(n.id)}
      aria-label={`${n.name}, ${n.designation ?? 'employee'}${t ? `, ${t.label}` : ''}`}>
      <span className="oc-avatar"><Avatar name={n.name} src={n.profile_photo} size={44} />{t && <i className={`oc-dot ${t.cls}`} title={t.label} />}</span>
      <b className="oc-name">{n.name}</b>
      <span className="oc-role">{n.designation || n.employee_code}</span>
      {n.department && <span className="oc-dept">{n.department}</span>}
      {(n.id === me || (n.pending_requests ?? 0) > 0 || n.manager_inactive) && (
        <span className="oc-flags">
          {n.id === me && <span className="oc-you">You</span>}
          {(n.pending_requests ?? 0) > 0 && <span className="oc-pending" title="Their own requests waiting for approval">{n.pending_requests} pending</span>}
          {n.manager_inactive && <span className="oc-warn" title="Their manager is no longer active">Manager inactive</span>}
        </span>
      )}
    </button>
  );
}

/** Person details in a pop-up, like the rest of the panel. */
function PersonDialog({ id, onClose, onChanged, onPick, onLocate }: { id: number | null; onClose: () => void; onChanged: () => void; onPick: (id: number) => void; onLocate: (id: number, chainNearestFirst: number[]) => void }) {
  const nav = useNavigate(); const toast = useToast(); const { can } = useAuth();
  const [c, setC] = useState<OrgCard | null>(null); const [pend, setPend] = useState<Record<string, number> | null>(null);
  const [err, setErr] = useState(''); const [loading, setLoading] = useState(false);
  const [mgr, setMgr] = useState(''); const [busy, setBusy] = useState(false); const [changing, setChanging] = useState(false);
  useEffect(() => {
    if (id == null) { setC(null); return; }
    let live = true; setLoading(true); setErr(''); setMgr(''); setChanging(false);
    void oc.orgChartCard(id).then((r) => {
      if (!live) return; setLoading(false);
      if (!r.ok || !r.data) { setErr(explain(r)); return; }
      const p = r.data.pending_requests;
      setPend(p && typeof p === 'object' ? p : null);
      setC({ ...r.data, pending_requests: typeof p === 'number' ? p : undefined });
    });
    return () => { live = false; };
  }, [id]);
  async function changeManager() {
    if (!c || !mgr) return;
    setBusy(true);
    const r = await empBulkTransfer({ employee_ids: [c.id], reports_to_id: Number(mgr), apply: true, note: 'Changed from Team structure' });
    setBusy(false);
    const row = r.data?.rows?.[0];
    if (!r.ok || row?.status === 'ERROR') { toast.err(row?.errors ? (Array.isArray(row.errors) ? row.errors.join(' ') : Object.values(row.errors).join(' ')) : explain(r)); return; }
    toast.ok('Manager changed.'); onChanged();
  }
  const t = c ? todayOf(c.today) : null;
  const canChange = can('employee.update') && !!c && !c.is_me;
  return (
    <Modal open={id != null} title={c?.name ?? 'Employee'} onClose={onClose} width={520}
      footer={<>
        <button className="btn" onClick={onClose}>Close</button>
        {!changing && c && <button className="btn" onClick={() => onLocate(c.id, (c.reporting_chain ?? []).map((p) => p.id))}><Crosshair size={15} /> Show in tree</button>}
        {changing && <button className="btn btn-primary" disabled={!mgr || busy} onClick={() => void changeManager()}>{busy ? 'Saving…' : 'Save manager'}</button>}
        {!changing && c?.can_open_profile && <button className="btn btn-primary" onClick={() => nav(`/employees/${encodeId(c.id)}`)}><ExternalLink size={15} /> Open profile</button>}
        {!changing && c?.is_me && <button className="btn btn-primary" onClick={() => nav('/profile')}>My profile</button>}
      </>}>
      {loading && <p className="muted">Loading…</p>}
      {err && <Banner kind="error">{err}</Banner>}
      {c && !loading && <div className="stack-sm">
        <div className="oc-panel-head">
          <Avatar name={c.name} src={c.profile_photo} size={60} zoom />
          <div><div className="muted small">{c.employee_code}{c.designation ? ` · ${c.designation}` : ''}</div>
            {t && <span className={`oc-status ${t.cls}`}><i className={`oc-dot ${t.cls}`} />{t.label} today</span>}</div>
        </div>
        <dl className="oc-facts">
          {c.department && <><dt>Department</dt><dd>{c.department}</dd></>}
          {c.branch && <><dt>Branch</dt><dd>{c.branch}</dd></>}
          <dt>Manager</dt><dd>{c.manager ? <button type="button" className="link-btn" onClick={() => onPick(c.manager!.id)}>{c.manager.name}</button> : <span className="muted">No manager set</span>}
            {canChange && !changing && <button type="button" className="link-btn" style={{ marginLeft: 10 }} onClick={() => setChanging(true)}><Pencil size={12} /> Change</button>}</dd>
          <dt>Team</dt><dd>{c.direct_count} direct · {c.team_count} in total</dd>
          {c.joining_date && <><dt>Joined</dt><dd>{fmtDate(c.joining_date)}</dd></>}
          {c.work_email && <><dt>Work email</dt><dd><a href={`mailto:${c.work_email}`}><Mail size={13} /> {c.work_email}</a></dd></>}
          {c.mobile && <><dt>Mobile</dt><dd><a href={`tel:${c.mobile}`}><Phone size={13} /> {c.mobile}</a></dd></>}
          {c.login_email && <><dt>Login email</dt><dd>{c.login_email}</dd></>}
        </dl>
        {(c.reporting_chain?.length ?? 0) > 0 && <div><div className="small muted">Reporting line (nearest first)</div><div className="oc-chain">{c.reporting_chain!.map((p, i) => <span key={p.id}>{i > 0 && <ChevronRight size={12} />}<button type="button" className="link-btn" onClick={() => onPick(p.id)}>{p.name}</button></span>)}</div></div>}
        {pend && (c.pending_total ?? 0) > 0 && <Banner kind="info">{c.pending_total} request(s) waiting: {Object.entries(pend).map(([k, v]) => `${k} ${v}`).join(', ')}.</Banner>}
        {changing && <div className="oc-change">
          <EmployeeSelect labelText={`New manager for ${c.name}`} value={mgr} onChange={setMgr} placeholder="Pick the new manager" />
          <button type="button" className="link-btn" onClick={() => { setChanging(false); setMgr(''); }}>Cancel change</button>
        </div>}
      </div>}
    </Modal>
  );
}

/** An element's box in the stage's own (unscaled) coordinates. */
function posInStage(stage: HTMLElement, el: HTMLElement) {
  const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
  const k = stage.offsetWidth ? s.width / stage.offsetWidth : 1;
  return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
}
const ZMIN = 0.08, ZMAX = 1.6;
/** Pan (drag / scroll) and zoom (buttons, Ctrl + wheel, fit) around the tree. */
function ZoomCanvas({ children, focusId, onFocused, onExpand, onCollapse }: {
  children: React.ReactNode; focusId: number | null; onFocused: () => void; onExpand: () => void; onCollapse: () => void;
}) {
  const vp = useRef<HTMLDivElement>(null); const stage = useRef<HTMLDivElement>(null);
  const [v, setV] = useState({ x: 0, y: 0, z: 1 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const first = useRef(true);
  const touched = useRef(false);
  const clampZ = (z: number) => Math.min(ZMAX, Math.max(ZMIN, z));

  const size = () => {
    const el = stage.current, box = vp.current;
    if (!el || !box) return null;
    return { w: el.offsetWidth, h: el.offsetHeight, vw: box.clientWidth, vh: box.clientHeight };
  };
  const fit = useCallback(() => {
    touched.current = true;
    const m = size(); if (!m) return;
    const z = clampZ(Math.min(1, (m.vw - 40) / m.w, (m.vh - 40) / m.h));
    setV({ z, x: (m.vw - m.w * z) / 2, y: Math.max(20, (m.vh - m.h * z) / 2) });
  }, []);
  /** 100%, with the top person centred at the top of the box. */
  const reset = useCallback(() => {
    const m = size(); const top = stage.current?.querySelector('[data-id]') as HTMLElement | null;
    if (!m) return;
    if (!top || !stage.current) { setV({ z: 1, x: Math.max(20, (m.vw - m.w) / 2), y: 20 }); return; }
    const p = posInStage(stage.current, top);
    setV({ z: 1, x: m.vw / 2 - (p.x + p.w / 2), y: 64 });
  }, []);
  useLayoutEffect(() => {
    if (!first.current) return; first.current = false;
    reset();
  }, [reset]);
  // keep the top person centred while the first teams load, until the user moves the view
  useEffect(() => {
    const el = stage.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => { if (!touched.current) reset(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [reset]);

  function zoomAt(z2: number, cx?: number, cy?: number) {
    touched.current = true;
    const box = vp.current; if (!box) return;
    const px = cx ?? box.clientWidth / 2, py = cy ?? box.clientHeight / 2;
    setV((o) => { const z = clampZ(z2); const k = z / o.z; return { z, x: px - (px - o.x) * k, y: py - (py - o.y) * k }; });
  }
  function onWheel(e: RWheelEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey) {
      const r = vp.current!.getBoundingClientRect();
      zoomAt(v.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX - r.left, e.clientY - r.top);
    } else {
      touched.current = true;
      setV((o) => ({ ...o, x: o.x - e.deltaX, y: o.y - e.deltaY }));
    }
  }
  // block the browser page zoom on Ctrl + wheel inside the box
  useEffect(() => {
    const el = vp.current; if (!el) return undefined;
    const h = (e: WheelEvent) => e.preventDefault();
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []);
  function onDown(e: RPointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, a, input')) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: v.x, vy: v.y, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onMove(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) { d.moved = true; touched.current = true; }
    setV((o) => ({ ...o, x: d.vx + dx, y: d.vy + dy }));
  }
  const onUp = () => { drag.current = null; };
  function onKey(e: React.KeyboardEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('input')) return;
    if (e.key === '+' || e.key === '=') zoomAt(v.z * 1.2);
    else if (e.key === '-') zoomAt(v.z / 1.2);
    else if (e.key === '0') fit();
  }

  // centre and flash one person
  useEffect(() => {
    if (focusId == null) return undefined;
    const t = window.setTimeout(() => {
      const box = vp.current, el = stage.current?.querySelector(`[data-id="${focusId}"]`) as HTMLElement | null;
      if (!box || !el || !stage.current) { onFocused(); return; }
      const p = posInStage(stage.current, el);
      touched.current = true;
      const z = Math.max(v.z, 0.8);
      setV({ z, x: box.clientWidth / 2 - (p.x + p.w / 2) * z, y: box.clientHeight / 3 - (p.y + p.h / 2) * z });
      el.classList.add('oc-flash'); window.setTimeout(() => el.classList.remove('oc-flash'), 2200);
      onFocused();
    }, 350);
    return () => window.clearTimeout(t);
  }, [focusId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="oc-zoom">
      <div className="oc-controls" role="toolbar" aria-label="Zoom and layout">
        <button type="button" className="icon-btn" title="Zoom out (−)" aria-label="Zoom out" onClick={() => zoomAt(v.z / 1.2)}><Minus size={15} /></button>
        <button type="button" className="oc-pct" title="Back to 100%" onClick={reset}>{Math.round(v.z * 100)}%</button>
        <button type="button" className="icon-btn" title="Zoom in (+)" aria-label="Zoom in" onClick={() => zoomAt(v.z * 1.2)}><Plus size={15} /></button>
        <span className="oc-sep" />
        <button type="button" className="icon-btn" title="Fit to screen (0)" aria-label="Fit to screen" onClick={fit}><Maximize size={15} /></button>
        <button type="button" className="icon-btn" title="Reset view" aria-label="Reset view" onClick={reset}><RotateCcw size={15} /></button>
        <span className="oc-sep" />
        <button type="button" className="btn btn-sm btn-ghost" title="Open the next level of teams" onClick={onExpand}><ChevronsUpDown size={14} /> Expand a level</button>
        <button type="button" className="btn btn-sm btn-ghost" title="Show only the top" onClick={onCollapse}><ChevronsDownUp size={14} /> Collapse all</button>
      </div>
      <div ref={vp} className="oc-viewport" tabIndex={0} aria-label="Team structure canvas. Drag to move, plus and minus keys to zoom."
        onWheel={onWheel} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}>
        <div ref={stage} className="oc-stage" style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.z})` }}>
          {children}
        </div>
      </div>
    </div>
  );
}
