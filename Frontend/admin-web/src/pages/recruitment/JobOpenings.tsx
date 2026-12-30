import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Briefcase, CalendarClock, Check, Copy, ExternalLink, Eye, Globe, MapPin, Pencil, Plus, RefreshCw, Search, Trash2, Users, X } from 'lucide-react';
import { PageHeader, Card, Banner } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { ToneBadge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { CheckField, DateField, SelectField, TextField, Toggle } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useRefs } from '../../components/useRefs';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { post, postForm } from '../../core/http';
import { useConfirm } from '../../components/ConfirmDialog';
import { explain, fieldErrors } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import { EP } from '../../config/api';
import type { FieldErrors } from '../../models/common';
import './recruitment.css';

type AnyObj = Record<string, any>;
const JOB_TYPES = [{ value: 'FULL_TIME', label: 'Full time' }, { value: 'PART_TIME', label: 'Part time' }, { value: 'INTERNSHIP', label: 'Internship' }, { value: 'CONTRACT', label: 'Contract' }];
const WORK_MODES = [{ value: 'OFFICE', label: 'At the office' }, { value: 'HYBRID', label: 'Hybrid' }, { value: 'REMOTE', label: 'Remote' }];
const Q_TYPES = [{ value: 'TEXT', label: 'Text answer' }, { value: 'YESNO', label: 'Yes / No' }, { value: 'NUMBER', label: 'Number' }, { value: 'CHOICE', label: 'Pick one option' }];
const label = (list: { value: string; label: string }[], v?: string) => list.find((x) => x.value === v)?.label ?? v ?? '';
const STATUS_TONE: Record<string, 'good' | 'info' | 'neutral'> = { OPEN: 'good', DRAFT: 'info', CLOSED: 'neutral' };

/** Recruitment › Job openings: the openings list first; the public careers page settings open in a pop-up. */
export default function JobOpenings() {
  const toast = useToast(); const nav = useNavigate(); const { can } = useAuth();
  const canEdit = can('applicant.update');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const list = useApi(() => post<AnyObj[]>(EP.recOpeningsList, { ...(status ? { status } : {}), ...(search.trim() ? { search: search.trim() } : {}) }), [status, search]);
  const [edit, setEdit] = useState<AnyObj | 'new' | null>(null);
  const [detail, setDetail] = useState<AnyObj | null>(null);
  const [careersOpen, setCareersOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const rows: AnyObj[] = Array.isArray(list.data) ? list.data : [];
  const summary = (list.raw?.summary ?? {}) as Record<string, number>;
  const careers = (list.raw?.careers_page ?? null) as { enabled?: boolean; link?: string } | null;

  const copy = (text?: string) => { if (text) void navigator.clipboard.writeText(text).then(() => toast.ok('Link copied.')); };
  async function changeStatus(id: number, next: string) {
    setBusy(true); const r = await post(EP.recOpeningsStatus, { opening_id: id, status: next }); setBusy(false);
    toast.result(r); if (r.ok) list.reload();
  }
  async function regenLink(id: number) {
    setBusy(true); const r = await post(EP.recOpeningsLink, { opening_id: id, regenerate: true }); setBusy(false);
    toast.result(r); if (r.ok) list.reload();
  }
  async function openDetail(id: number) {
    const r = await post<AnyObj>(EP.recOpeningsDetail, { opening_id: id });
    if (r.ok && r.data) setDetail(r.data); else toast.err(explain(r));
  }
  const total = (summary.DRAFT ?? 0) + (summary.OPEN ?? 0) + (summary.CLOSED ?? 0);

  return (
    <div className="page stack jo-page">
      <PageHeader title="Job openings" subtitle="Post jobs, share the application link, and see who applied."
        actions={<>
          <button className="btn" onClick={() => setCareersOpen(true)}><Globe size={16} /> Careers page</button>
          {canEdit && <button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} /> New opening</button>}
        </>} />

      <div className="jo-tiles">
        {[['', 'All', total], ['OPEN', 'Open', summary.OPEN ?? 0], ['DRAFT', 'Draft', summary.DRAFT ?? 0], ['CLOSED', 'Closed', summary.CLOSED ?? 0]].map(([k, l, n]) => (
          <button key={String(k)} type="button" className={`jo-tile ${status === k ? 'on' : ''}`} data-k={k} onClick={() => setStatus(String(k))} aria-pressed={status === k}>
            <span className="jo-tile-n">{n}</span><span className="jo-tile-l">{l}</span>
          </button>
        ))}
      </div>

      <div className={`jo-careers ${careers?.enabled ? 'on' : ''}`}>
        <Globe size={16} aria-hidden="true" />
        {careers?.enabled
          ? <><span>Careers page is <b>on</b>. It lists every open job.</span>{careers.link && <><a href={careers.link} target="_blank" rel="noreferrer" className="jo-link">{careers.link.replace(/^https?:\/\//, '')}</a><button className="btn btn-sm" onClick={() => copy(careers.link)}><Copy size={14} /> Copy</button></>}</>
          : <span>Careers page is <b>off</b>. Turn it on to show all open jobs on one public page.</span>}
        <button className="btn btn-sm btn-ghost" style={{ marginLeft: 'auto' }} onClick={() => setCareersOpen(true)}>Settings</button>
      </div>

      <Card flush>
        <div className="jo-toolbar">
          <div className="jo-search"><Search size={15} aria-hidden="true" /><input aria-label="Search openings" placeholder="Search by job title" value={search} onChange={(e) => setSearch(e.target.value)} />{search && <button type="button" aria-label="Clear" onClick={() => setSearch('')}><X size={14} /></button>}</div>
        </div>
        <Async loading={list.loading} error={list.error} hasData={!!list.data} onRetry={list.retry}>
          {rows.length === 0 ? (
            <div className="jo-empty">
              <Briefcase size={28} aria-hidden="true" />
              <b>{search || status ? 'No openings match' : 'No job openings yet'}</b>
              <span className="muted small">{search || status ? 'Try another search or status.' : 'Create an opening, open it, then share its link. People apply online and appear in Applicants.'}</span>
              {canEdit && !search && !status && <button className="btn btn-primary btn-sm" onClick={() => setEdit('new')}><Plus size={14} /> New opening</button>}
            </div>
          ) : (
            <div className="jo-list">
              {rows.map((o) => (
                <div key={o.id} className="jo-row">
                  <div className="jo-main">
                    <div className="jo-title"><b>{o.title}</b><ToneBadge tone={STATUS_TONE[o.status] ?? 'neutral'}>{o.status_label ?? o.status}</ToneBadge></div>
                    <div className="jo-meta">
                      {(o.department?.name || o.designation?.name) && <span>{[o.department?.name, o.designation?.name].filter(Boolean).join(' · ')}</span>}
                      <span>{label(JOB_TYPES, o.job_type)} · {label(WORK_MODES, o.work_mode)}</span>
                      {(o.location || o.branch?.name) && <span><MapPin size={12} /> {o.location || o.branch?.name}</span>}
                      {o.closes_on && <span><CalendarClock size={12} /> Closes {fmtDate(o.closes_on)}</span>}
                      {o.openings > 1 && <span>{o.openings} positions</span>}
                    </div>
                    {o.status === 'OPEN' && o.accepting === false && o.not_accepting_reason && <div className="jo-warn">Not taking applications: {o.not_accepting_reason}</div>}
                    {o.status === 'OPEN' && o.link && (
                      <div className="jo-linkrow">
                        <a href={o.link} target="_blank" rel="noreferrer" className="jo-link">{String(o.link).replace(/^https?:\/\//, '')}</a>
                        <button className="btn btn-sm" onClick={() => copy(o.link)}><Copy size={14} /> Copy link</button>
                        {canEdit && <button className="icon-btn" title="Make a new link (the old one stops working)" aria-label="Make a new link" disabled={busy} onClick={() => void regenLink(o.id)}><RefreshCw size={14} /></button>}
                      </div>
                    )}
                    {o.status === 'DRAFT' && <div className="small muted">Draft. Open it to get a link people can apply on.</div>}
                  </div>
                  <button type="button" className="jo-apps" onClick={() => nav(`/recruitment/applicants?job_opening_id=${o.id}`)} title="View applications">
                    <span className="jo-apps-n">{o.applications ?? o.applications_count ?? 0}</span><span className="jo-apps-l"><Users size={12} /> applied</span>
                  </button>
                  <div className="jo-actions">
                    <button className="icon-btn" title="Details" aria-label="Details" onClick={() => void openDetail(o.id)}><Eye size={16} /></button>
                    {canEdit && <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => setEdit(o)}><Pencil size={16} /></button>}
                    {canEdit && (o.status !== 'OPEN'
                      ? <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void changeStatus(o.id, 'OPEN')}>{o.status === 'CLOSED' ? 'Reopen' : 'Open'}</button>
                      : <button className="btn btn-sm" disabled={busy} onClick={() => void changeStatus(o.id, 'CLOSED')}>Close</button>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Async>
      </Card>

      <OpeningModal value={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); list.reload(); }} />
      {careersOpen && <CareersPanel onClose={() => setCareersOpen(false)} onSaved={() => list.reload()} />}
      {detail && (
        <Modal open title={detail.title || 'Opening details'} onClose={() => setDetail(null)} width={560}
          footer={<><button className="btn" onClick={() => setDetail(null)}>Close</button><button className="btn btn-primary" onClick={() => nav(`/recruitment/applicants?job_opening_id=${detail.id}`)}><Users size={15} /> View applications</button></>}>
          <div className="stack-sm">
            {detail.link && <div className="jo-linkrow"><a href={detail.link} target="_blank" rel="noreferrer" className="jo-link">{detail.link}</a><button className="btn btn-sm" onClick={() => copy(detail.link)}><Copy size={14} /> Copy</button></div>}
            {detail.by_stage && Object.keys(detail.by_stage).length > 0 && <div><div className="small muted">Applications by stage</div><div className="jo-chips">{Object.entries(detail.by_stage).map(([k, v]) => <span key={k} className="jo-chip">{k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, ' ')} <b>{String(v)}</b></span>)}</div></div>}
            {detail.by_source && Object.keys(detail.by_source).length > 0 && <div><div className="small muted">Where they came from</div><div className="jo-chips">{Object.entries(detail.by_source).map(([k, v]) => <span key={k} className="jo-chip">{k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, ' ')} <b>{String(v)}</b></span>)}</div></div>}
            {Array.isArray(detail.rounds) && detail.rounds.length > 0 && <div><div className="small muted">Interview rounds</div><div className="jo-chips">{detail.rounds.map((r: string, i: number) => <span key={r + i} className="jo-chip">{i + 1}. {r}</span>)}</div></div>}
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Public careers page settings, in a pop-up like the rest of the panel. Batch 66: theme, header, logos, headline,
 *  "Why join us", contact and links, what the page shows, and a Preview that works while the page is off. */
type Perk = { title: string; text: string };
type Opt = { value: string; label: string };
const THEME_HINT: Record<string, string> = { LIGHT: 'White page (default).', DARK: 'Dark page; use a logo made for dark backgrounds.', AUTO: 'Light or dark, as set on the visitor’s device.' };
function CareersPanel({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const { can } = useAuth(); const confirm = useConfirm();
  const s = useApi(() => post<AnyObj>(EP.recCareersSettings, {}), []);
  const [f, setF] = useState<Record<string, string>>({});
  const [b, setB] = useState<Record<string, boolean>>({});
  const [perks, setPerks] = useState<Perk[]>([]);
  const [logo, setLogo] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [base, setBase] = useState('');
  const [busy, setBusy] = useState(false); const [errs, setErrs] = useState<FieldErrors>({});
  useEffect(() => {
    if (!s.data) return;
    const d = s.data;
    const nf = {
      slug: String(d.slug ?? ''), intro: String(d.intro ?? ''), tagline: String(d.tagline ?? ''), headline: String(d.headline ?? ''),
      brand_color: /^#[0-9a-f]{6}$/i.test(String(d.brand_color ?? '')) ? String(d.brand_color) : '#173b67',
      theme_mode: String(d.theme_mode ?? 'LIGHT'), header_style: String(d.header_style ?? 'BRAND'),
      contact_email: String(d.contact_email ?? ''), website_url: String(d.website_url ?? ''), linkedin_url: String(d.linkedin_url ?? ''), instagram_url: String(d.instagram_url ?? ''),
    };
    const nb = { enabled: !!d.enabled, logo_on_badge: !!d.logo_on_badge, show_filters: d.show_filters !== false, show_posted_date: d.show_posted_date !== false };
    const np = Array.isArray(d.perks) ? (d.perks as Perk[]).map((p) => ({ title: p.title ?? '', text: p.text ?? '' })) : [];
    setF(nf); setB(nb); setPerks(np); setLogo(null); setRemoveLogo(false);
    setBase(JSON.stringify([nf, nb, np]));
  }, [s.data]);
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const tog = (k: string) => (v: boolean) => setB((p) => ({ ...p, [k]: v }));
  // batch 66b: page address checked while typing (lowercase, spaces -> dashes, then the server says free / taken)
  const [slugState, setSlugState] = useState<{ slug: string; available: boolean; reason: string | null; suggestion: string | null; message: string } | null>(null);
  const [slugChecking, setSlugChecking] = useState(false);
  const savedSlug = String(s.data?.slug ?? '');
  const slug = f.slug ?? '';
  useEffect(() => {
    if (!s.data || !slug || slug === savedSlug) { setSlugState(null); setSlugChecking(false); return undefined; }
    setSlugChecking(true);
    const t = window.setTimeout(async () => {
      const r = await post<{ slug: string; available: boolean; reason: string | null; suggestion: string | null }>(EP.recCareersSlugCheck, { slug });
      setSlugChecking(false);
      if (r.ok && r.data) setSlugState({ ...r.data, message: r.message });
      else setSlugState(null);
    }, 400);
    return () => window.clearTimeout(t);
  }, [slug, savedSlug, s.data]);
  const slugBlocked = !!slug && slug !== savedSlug && (slugChecking || (!!slugState && slugState.slug === slug && !slugState.available));
  const normSlug = (v: string) => v.toLowerCase().replace(/\s+/g, '-').replace(/_/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').slice(0, 60);
  const dirty = !!base && (JSON.stringify([f, b, perks]) !== base || !!logo || removeLogo);
  const choices = (s.data?.choices ?? {}) as { theme_mode?: Opt[]; header_style?: Opt[] };
  const themeOpts = choices.theme_mode?.length ? choices.theme_mode : [{ value: 'LIGHT', label: 'Light' }, { value: 'DARK', label: 'Dark' }, { value: 'AUTO', label: 'Follow device' }];
  const headerOpts = choices.header_style?.length ? choices.header_style : [{ value: 'BRAND', label: 'Brand colour' }, { value: 'LIGHT', label: 'Light' }];
  const darkLogo = removeLogo ? null : logo ? URL.createObjectURL(logo) : (s.data?.dark_logo as string | null) ?? null;

  async function close() {
    if (dirty && !(await confirm({ title: 'Leave without saving?', message: 'You changed the careers page settings but have not saved them.', confirmText: 'Leave', danger: true }))) return;
    onClose();
  }
  function check(): FieldErrors {
    const e: FieldErrors = {};
    if (f.contact_email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(f.contact_email.trim())) e.contact_email = 'Enter a valid email.';
    (['website_url', 'linkedin_url', 'instagram_url'] as const).forEach((k) => { const v = (f[k] ?? '').trim(); if (v && !/^(https?:\/\/)?[^\s/]+\.[^\s]{2,}/i.test(v)) e[k] = 'A web link like https://example.com.'; });
    if (perks.some((p) => !p.title.trim() && p.text.trim())) e.perks = 'Every “Why join us” row needs a title.';
    if (logo && (logo.size > 1024 * 1024 || !/\.(png|jpe?g|webp|svg)$/i.test(logo.name))) e.dark_logo = 'PNG, JPG, WEBP or SVG up to 1 MB.';
    return e;
  }
  async function save() {
    const e = check(); setErrs(e); if (Object.keys(e).length) return;
    const body: Record<string, unknown> = {
      enabled: b.enabled, slug: f.slug.trim(), intro: f.intro.trim(), tagline: f.tagline.trim(), headline: f.headline.trim(), brand_color: f.brand_color,
      theme_mode: f.theme_mode, header_style: f.header_style, logo_on_badge: b.logo_on_badge, show_filters: b.show_filters, show_posted_date: b.show_posted_date,
      contact_email: f.contact_email.trim(), website_url: f.website_url.trim(), linkedin_url: f.linkedin_url.trim(), instagram_url: f.instagram_url.trim(),
      perks: perks.filter((p) => p.title.trim()).map((p) => ({ title: p.title.trim(), text: p.text.trim() })),
      ...(removeLogo && !logo ? { remove_dark_logo: true } : {}),
    };
    setBusy(true);
    const r = logo ? await postForm(EP.recCareersSettings, { ...body, perks: JSON.stringify(body.perks) }, [{ field: 'dark_logo', file: logo }]) : await post(EP.recCareersSettings, body);
    setBusy(false); toast.result(r);
    if (!r.ok) { setErrs(fieldErrors(r)); return; }
    onSaved(); onClose(); // close the pop-up once saved
  }
  const ro = !can('applicant.update');
  const previewLink = s.data?.preview_link ? String(s.data.preview_link) : '';
  return (
    <Modal open title="Careers page" onClose={() => void close()} width={760} closeOnOverlay={false}
      footer={<>
        {previewLink && <a className="btn" href={previewLink} target="_blank" rel="noreferrer" style={{ marginRight: 'auto' }} title={dirty ? 'Shows the saved settings. Save first to see your changes.' : 'Opens the page as visitors see it, also while it is off (link works for 24 hours).'}><Eye size={15} /> Preview{dirty ? ' (saved version)' : ''}</a>}
        <button className="btn" onClick={() => void close()}>Close</button>
        {!ro && <button className="btn btn-primary" disabled={busy || !s.data || !dirty || slugBlocked} title={slugBlocked ? 'Choose a free page address first.' : undefined} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>}
      </>}>
        <p className="small muted" style={{ marginTop: 0 }}>One public page that lists all your open jobs. Each job also has its own link. Preview shows the page even while it is off.</p>
        <Async loading={s.loading} error={s.error} hasData={!!s.data} onRetry={s.retry}>
          <div className="stack cp-form">
            <section className="cp-sec">
              <h4>Page</h4>
              <Toggle label="Show the careers page" checked={!!b.enabled} onChange={tog('enabled')} disabled={ro} hint="Off by default. Job links keep working either way." />
              {s.data?.link && <div className="jo-linkrow"><a href={String(s.data.link)} target="_blank" rel="noreferrer" className="jo-link">{String(s.data.link)}</a><a className="icon-btn" href={String(s.data.link)} target="_blank" rel="noreferrer" aria-label="Open the careers page"><ExternalLink size={14} /></a></div>}
              <TextField label="Page address" value={slug} onChange={(v) => set('slug')(normSlug(v))} placeholder="e.g. acme-technologies" maxLength={60} disabled={ro}
                error={errs.slug ?? (slugState && slugState.slug === slug && !slugState.available ? slugState.message : undefined)}
                hint={!slug ? 'The last part of the link. Lowercase letters, numbers and dashes.' : slug === savedSlug ? 'Your current address.' : slugChecking ? 'Checking…' : slugState?.available ? undefined : 'The last part of the link. Lowercase letters, numbers and dashes.'} />
              {slug && slug !== savedSlug && !slugChecking && slugState?.slug === slug && (
                slugState.available
                  ? <div className="cp-slug ok"><Check size={14} /> Available</div>
                  : slugState.suggestion ? <div className="cp-slug"><span className="small muted">Try</span> <button type="button" className="btn btn-sm" onClick={() => set('slug')(slugState.suggestion!)}>Use {slugState.suggestion}</button></div> : null
              )}
            </section>

            <section className="cp-sec">
              <h4>Look</h4>
              <div className="form-2">
                <SelectField label="Theme" allowEmpty={false} value={f.theme_mode ?? 'LIGHT'} onChange={set('theme_mode')} options={themeOpts} disabled={ro} error={errs.theme_mode} hint={THEME_HINT[f.theme_mode ?? 'LIGHT']} />
                <SelectField label="Header" allowEmpty={false} value={f.header_style ?? 'BRAND'} onChange={set('header_style')} options={headerOpts} disabled={ro} error={errs.header_style}
                  hint={f.header_style === 'LIGHT' ? 'A plain header; the brand colour is used on buttons only.' : 'The header is filled with your brand colour.'} />
              </div>
              <div className="field">
                <label htmlFor="brand-color">Brand colour</label>
                <div className="brand-pick">
                  <input id="brand-color" type="color" value={f.brand_color ?? '#173b67'} onChange={(e) => set('brand_color')(e.target.value)} disabled={ro} />
                  <code>{f.brand_color}</code>
                  <span className="brand-preview" style={{ background: f.brand_color }}>Apply now</span>
                </div>
                <span className="hint">Used on the careers page, job pages, offers and joining forms.</span>
              </div>
              <Toggle label="Show the logo on a white badge" checked={!!b.logo_on_badge} onChange={tog('logo_on_badge')} disabled={ro} hint="Turn on when your normal logo is hard to see on the header colour." />
              <div className="field">
                <label>Logo for dark backgrounds <span className="muted small">(optional)</span></label>
                <div className="cp-logo">
                  <span className="cp-logo-box" style={{ background: f.header_style === 'LIGHT' && f.theme_mode === 'LIGHT' ? '#1f2937' : f.brand_color }}>
                    {darkLogo ? <img src={darkLogo} alt="Dark background logo" /> : <span className="small">No logo</span>}
                  </span>
                  {!ro && <div className="row-actions">
                    <label className="btn btn-sm"><input type="file" accept=".png,.jpg,.jpeg,.webp,.svg" hidden onChange={(e) => { const fl = e.target.files?.[0] ?? null; setLogo(fl); setRemoveLogo(false); e.target.value = ''; }} />{darkLogo ? 'Change' : 'Upload'}</label>
                    {darkLogo && <button type="button" className="btn btn-sm" onClick={() => { setLogo(null); setRemoveLogo(!!s.data?.dark_logo); }}>Remove</button>}
                  </div>}
                </div>
                {errs.dark_logo ? <span className="err">{errs.dark_logo}</span> : <span className="hint">A white or light version of your logo, shown on the dark theme and the brand-colour header. PNG, JPG, WEBP or SVG, up to 1 MB.</span>}
              </div>
            </section>

            <section className="cp-sec">
              <h4>Words</h4>
              <TextField label="Headline" value={f.headline ?? ''} onChange={set('headline')} maxLength={120} placeholder="e.g. Come build the future of payroll with us" error={errs.headline} disabled={ro}
                hint="The big line at the top of the page. Leave empty for “Careers at <company>”." />
              <TextField label="Tagline" value={f.tagline ?? ''} onChange={set('tagline')} maxLength={150} placeholder="e.g. Build what matters, with people who care." error={errs.tagline} disabled={ro}
                hint="One line under the headline." />
              <TextField label="About us" multiline rows={4} value={f.intro ?? ''} onChange={set('intro')} maxLength={5000} placeholder="e.g. We are a 40-person team in Pune building payroll software. We value ownership, learning and kindness." error={errs.intro} disabled={ro}
                hint="A short paragraph about working with you." />
            </section>

            <section className="cp-sec">
              <h4>Why join us <span className="muted small">({perks.length} of 6)</span></h4>
              {perks.length === 0 && <div className="small muted">Optional. Up to 6 short reasons, shown as cards. For example: “Flexible hours: start any time between 8 and 11”.</div>}
              {perks.map((p, i) => (
                <div key={i} className="cp-perk">
                  <TextField label={`Title ${i + 1}`} value={p.title} onChange={(v) => setPerks((x) => x.map((q, j) => (j === i ? { ...q, title: v } : q)))} maxLength={60} placeholder="e.g. Health cover" disabled={ro} />
                  <TextField label="One line" value={p.text} onChange={(v) => setPerks((x) => x.map((q, j) => (j === i ? { ...q, text: v } : q)))} maxLength={140} placeholder="e.g. ₹5 lakh family cover from day one" disabled={ro} />
                  {!ro && <button type="button" className="icon-btn" aria-label={`Remove row ${i + 1}`} onClick={() => setPerks((x) => x.filter((_, j) => j !== i))}><Trash2 size={15} /></button>}
                </div>
              ))}
              {errs.perks && <span className="err">{errs.perks}</span>}
              {!ro && perks.length < 6 && <div><button type="button" className="btn btn-sm" onClick={() => setPerks((x) => [...x, { title: '', text: '' }])}><Plus size={14} /> Add a reason</button></div>}
            </section>

            <section className="cp-sec">
              <h4>Contact and links</h4>
              <div className="form-2">
                <TextField label="Contact email" type="email" value={f.contact_email ?? ''} onChange={set('contact_email')} placeholder="e.g. careers@acme.in" error={errs.contact_email} disabled={ro} hint="Shown in the footer for questions." />
                <TextField label="Website" value={f.website_url ?? ''} onChange={set('website_url')} placeholder="e.g. https://acme.in" error={errs.website_url} disabled={ro} hint="Adds a “Visit website” button." />
                <TextField label="LinkedIn" value={f.linkedin_url ?? ''} onChange={set('linkedin_url')} placeholder="e.g. https://linkedin.com/company/acme" error={errs.linkedin_url} disabled={ro} />
                <TextField label="Instagram" value={f.instagram_url ?? ''} onChange={set('instagram_url')} placeholder="e.g. https://instagram.com/acme" error={errs.instagram_url} disabled={ro} />
              </div>
              <div className="small muted">“https://” is added for you.</div>
            </section>

            <section className="cp-sec">
              <h4>Show on the page</h4>
              <Toggle label="Search and filters above the job list" checked={!!b.show_filters} onChange={tog('show_filters')} disabled={ro} hint="Department, location and job type filters." />
              <Toggle label="When each job was posted" checked={!!b.show_posted_date} onChange={tog('show_posted_date')} disabled={ro} />
            </section>
          </div>
        </Async>
    </Modal>
  );
}

/** batch 66: CHOICE has 2-10 options; NUMBER may have min / max; TEXT may have a max length (10-3000, default 1000). */
type Q = { label: string; type: string; required: boolean; options: string[]; min: string; max: string; max_length: string };

/** Create / edit an opening, in sections, with an example in every field. */
function OpeningModal({ value, onClose, onSaved }: { value: AnyObj | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const refs = useRefs();
  const open = value !== null;
  const edit = value && value !== 'new' ? value : null;
  const [f, setF] = useState<Record<string, string>>({});
  const [resume, setResume] = useState(true);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [rounds, setRounds] = useState<string[]>([]);
  const [newRound, setNewRound] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({}); const [top, setTop] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!open) return;
    const s = (v: unknown) => (v == null ? '' : String(v));
    setF({
      title: s(edit?.title), department_id: s(edit?.department?.id), designation_id: s(edit?.designation?.id), branch_id: s(edit?.branch?.id),
      location: s(edit?.location), job_type: s(edit?.job_type) || 'FULL_TIME', work_mode: s(edit?.work_mode) || 'OFFICE',
      experience_min: edit?.experience_min != null ? String(Number(edit.experience_min)) : '', experience_max: edit?.experience_max != null ? String(Number(edit.experience_max)) : '',
      salary_text: s(edit?.salary_text), openings: s(edit?.openings ?? 1), closes_on: s(edit?.closes_on), description: s(edit?.description),
    });
    setResume(edit ? edit.resume_required !== false : true);
    setQuestions(Array.isArray(edit?.questions) ? edit!.questions.map((q: AnyObj) => ({ label: String(q.label ?? ''), type: String(q.type ?? 'TEXT'), required: !!q.required,
      options: Array.isArray(q.options) ? q.options.map(String) : [], min: q.min != null ? String(q.min) : '', max: q.max != null ? String(q.max) : '',
      max_length: q.max_length != null && Number(q.max_length) !== 1000 ? String(q.max_length) : '' })) : []);
    setRounds(Array.isArray(edit?.rounds) ? edit!.rounds.map(String) : []);
    setNewRound(''); setErrs({}); setTop('');
  }, [open, edit]);

  function addRound() { const v = newRound.trim(); if (v && rounds.length < 10) { setRounds((x) => [...x, v]); setNewRound(''); } }

  async function save() {
    const e: FieldErrors = {};
    if (!f.title?.trim()) e.title = 'Give the job a title.';
    const mn = f.experience_min ? Number(f.experience_min) : null, mx = f.experience_max ? Number(f.experience_max) : null;
    if (mn != null && (Number.isNaN(mn) || mn < 0 || mn > 60)) e.experience_min = '0 to 60 years.';
    if (mx != null && (Number.isNaN(mx) || mx < 0 || mx > 60)) e.experience_max = '0 to 60 years.';
    if (mn != null && mx != null && mx < mn) e.experience_max = 'Must be at least the minimum.';
    if (f.openings && !(Number(f.openings) >= 1)) e.openings = 'At least 1.';
    if (questions.some((q) => !q.label.trim())) e.questions = 'Every question needs its text, or remove the empty one.';
    questions.forEach((q, i) => {
      if (e.questions) return;
      const opts = q.options.map((o) => o.trim()).filter(Boolean);
      if (q.type === 'CHOICE' && (opts.length < 2 || opts.length > 10)) e.questions = `Question ${i + 1}: give 2 to 10 options.`;
      else if (q.type === 'CHOICE' && new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) e.questions = `Question ${i + 1}: an option is listed twice.`;
      else if (q.type === 'NUMBER' && q.min !== '' && q.max !== '' && Number(q.min) > Number(q.max)) e.questions = `Question ${i + 1}: the lowest is more than the highest.`;
      else if (q.type === 'TEXT' && q.max_length !== '' && (Number(q.max_length) < 10 || Number(q.max_length) > 3000)) e.questions = `Question ${i + 1}: the length limit must be 10 to 3000 characters.`;
    });
    setErrs(e); if (Object.keys(e).length) { setTop('Please fix the highlighted fields.'); return; }
    setBusy(true); setTop('');
    const r = await post(EP.recOpeningsSave, {
      ...(edit?.id ? { opening_id: edit.id } : {}),
      title: f.title.trim(), location: (f.location ?? '').trim(), job_type: f.job_type, work_mode: f.work_mode,
      department_id: f.department_id ? Number(f.department_id) : null, designation_id: f.designation_id ? Number(f.designation_id) : null, branch_id: f.branch_id ? Number(f.branch_id) : null,
      experience_min: mn, experience_max: mx, salary_text: (f.salary_text ?? '').trim(), openings: f.openings ? Number(f.openings) : 1,
      closes_on: f.closes_on || null, description: (f.description ?? '').trim(), resume_required: resume,
      questions: questions.map((q) => ({ label: q.label.trim(), type: q.type, required: q.required,
        ...(q.type === 'CHOICE' ? { options: q.options.map((o) => o.trim()).filter(Boolean) } : {}),
        ...(q.type === 'NUMBER' ? { ...(q.min !== '' ? { min: Number(q.min) } : {}), ...(q.max !== '' ? { max: Number(q.max) } : {}) } : {}),
        ...(q.type === 'TEXT' && q.max_length !== '' ? { max_length: Number(q.max_length) } : {}) })), rounds,
    });
    setBusy(false);
    if (!r.ok) { setErrs(fieldErrors(r)); setTop(explain(r)); return; }
    toast.result(r); onSaved();
  }

  return (
    <Modal guard open={open} title={edit ? 'Edit job opening' : 'New job opening'} onClose={onClose} width={760}
      footer={<><span className="small muted" style={{ marginRight: 'auto' }}>{edit ? '' : 'New openings start as a draft. Open it when you are ready to share.'}</span><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : edit ? 'Save changes' : 'Save as draft'}</button></>}>
      <div className="jo-form">
        {top && <Banner kind="error">{top}</Banner>}
        <section>
          <h4>Basics</h4>
          <TextField label="Job title" required value={f.title ?? ''} onChange={set('title')} placeholder="e.g. Senior Flutter Developer" maxLength={150} error={errs.title} />
          <div className="form-3">
            <SelectField label="Department" value={f.department_id ?? ''} onChange={set('department_id')} options={refs.departments} placeholder="Any department" error={errs.department_id} />
            <SelectField label="Designation" value={f.designation_id ?? ''} onChange={set('designation_id')} options={refs.designations} placeholder="Not set" error={errs.designation_id}
              info="Used as the job title on the offer letter when they are hired." />
            <SelectField label="Branch" value={f.branch_id ?? ''} onChange={set('branch_id')} options={refs.branches} placeholder="Not set" error={errs.branch_id} />
          </div>
        </section>
        <section>
          <h4>Role details</h4>
          <div className="form-3">
            <SelectField label="Job type" allowEmpty={false} value={f.job_type ?? 'FULL_TIME'} onChange={set('job_type')} options={JOB_TYPES} />
            <SelectField label="Work mode" allowEmpty={false} value={f.work_mode ?? 'OFFICE'} onChange={set('work_mode')} options={WORK_MODES} />
            <TextField label="Location" value={f.location ?? ''} onChange={set('location')} placeholder="e.g. Pune, Baner" maxLength={150} error={errs.location} hint="Leave empty to use the branch." />
          </div>
          <div className="form-3">
            <TextField label="Experience from (years)" kind="decimal" maxLength={4} value={f.experience_min ?? ''} onChange={set('experience_min')} placeholder="e.g. 2" error={errs.experience_min} />
            <TextField label="Experience to (years)" kind="decimal" maxLength={4} value={f.experience_max ?? ''} onChange={set('experience_max')} placeholder="e.g. 5" error={errs.experience_max} hint="Leave both empty for freshers welcome." />
            <TextField label="Positions" kind="digits" maxLength={3} value={f.openings ?? ''} onChange={set('openings')} placeholder="e.g. 1" error={errs.openings} hint="How many people you will hire." />
          </div>
          <TextField label="Job description" multiline rows={6} value={f.description ?? ''} onChange={set('description')} error={errs.description}
            placeholder={'e.g. What you will do:\n• Build and ship features in our Flutter app\n• Work with the design and backend teams\n\nWhat we look for:\n• 2+ years of Flutter\n• Clean, tested code'} />
        </section>
        <section>
          <h4>Pay and dates</h4>
          <div className="form-2">
            <TextField label="Salary range" value={f.salary_text ?? ''} onChange={set('salary_text')} placeholder="e.g. 6–10 LPA, or Not disclosed" maxLength={100} error={errs.salary_text} hint="Shown exactly as you write it." />
            <DateField label="Applications close on" value={f.closes_on ?? ''} onChange={set('closes_on')} error={errs.closes_on} hint="The link stops taking applications after this date. Empty = no end date." />
          </div>
        </section>
        <section>
          <h4>Application form</h4>
          <CheckField label="Ask for a résumé (required)" checked={resume} onChange={setResume} />
          <div className="small muted">Name, email and mobile are always asked. Add up to 15 questions of your own.</div>
          {questions.map((q, i) => {
            const up = (p: Partial<Q>) => setQuestions((x) => x.map((y, j) => (j === i ? { ...y, ...p } : y)));
            return (
              <div key={i} className="jo-qwrap">
                <div className="jo-q">
                  <span className="round-no">{i + 1}</span>
                  <TextField label="Question" value={q.label} onChange={(v) => up({ label: v })} placeholder="e.g. What is your notice period?" maxLength={200} />
                  <SelectField label="Answer type" allowEmpty={false} value={q.type} onChange={(v) => up({ type: v, ...(v === 'CHOICE' && q.options.length < 2 ? { options: [...q.options, '', ''].slice(0, Math.max(2, q.options.length)) } : {}) })} options={Q_TYPES} />
                  <CheckField label="Required" checked={q.required} onChange={(v) => up({ required: v })} />
                  <button type="button" className="icon-btn" aria-label="Remove question" onClick={() => setQuestions((x) => x.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
                </div>
                {q.type === 'CHOICE' && (
                  <div className="jo-qx">
                    <div className="small muted">Options the person picks from (2 to 10)</div>
                    <div className="jo-opts">
                      {q.options.map((o, k) => (
                        <span key={k} className="jo-opt">
                          <input className="input" aria-label={`Option ${k + 1}`} value={o} maxLength={80} placeholder={['e.g. Immediately', 'e.g. 15 days', 'e.g. 30 days', 'e.g. 60 days'][k] ?? `Option ${k + 1}`}
                            onChange={(e) => up({ options: q.options.map((z, m) => (m === k ? e.target.value : z)) })} />
                          {q.options.length > 2 && <button type="button" className="icon-btn" aria-label={`Remove option ${k + 1}`} onClick={() => up({ options: q.options.filter((_, m) => m !== k) })}><X size={14} /></button>}
                        </span>
                      ))}
                      {q.options.length < 10 && <button type="button" className="btn btn-sm" onClick={() => up({ options: [...q.options, ''] })}><Plus size={14} /> Option</button>}
                    </div>
                  </div>
                )}
                {q.type === 'NUMBER' && (
                  <div className="jo-qx jo-qrow">
                    <TextField label="Lowest allowed" kind="decimal" value={q.min} onChange={(v) => up({ min: v })} placeholder="e.g. 0" hint="Optional" />
                    <TextField label="Highest allowed" kind="decimal" value={q.max} onChange={(v) => up({ max: v })} placeholder="e.g. 40" hint="Optional" />
                  </div>
                )}
                {q.type === 'TEXT' && (
                  <div className="jo-qx jo-qrow">
                    <TextField label="Longest answer (characters)" kind="digits" value={q.max_length} onChange={(v) => up({ max_length: v })} placeholder="1000" hint="10 to 3000. Empty = 1000." />
                  </div>
                )}
              </div>
            );
          })}
          {errs.questions && <div className="err">{errs.questions}</div>}
          {questions.length < 15 && <div><button type="button" className="btn btn-sm" onClick={() => setQuestions((x) => [...x, { label: '', type: 'TEXT', required: false, options: [], min: '', max: '', max_length: '' }])}><Plus size={14} /> Add a question</button></div>}
        </section>
        <section>
          <h4>Interview rounds</h4>
          <div className="small muted">In order, up to 10. They are suggested when you schedule interviews for this job.</div>
          {rounds.map((r, i) => (
            <div key={`${r}-${i}`} className="round-row">
              <span className="round-no">{i + 1}</span><span className="round-label">{r}</span>
              <button type="button" className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => setRounds((x) => { const y = [...x]; [y[i - 1], y[i]] = [y[i], y[i - 1]]; return y; })}><ArrowUp size={14} /></button>
              <button type="button" className="icon-btn" aria-label="Move down" disabled={i === rounds.length - 1} onClick={() => setRounds((x) => { const y = [...x]; [y[i + 1], y[i]] = [y[i], y[i + 1]]; return y; })}><ArrowDown size={14} /></button>
              <button type="button" className="icon-btn" aria-label={`Remove ${r}`} onClick={() => setRounds((x) => x.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
            </div>
          ))}
          {rounds.length < 10 && (
            <div className="jo-addround">
              <TextField label="Add a round" value={newRound} onChange={setNewRound} placeholder={rounds.length ? 'e.g. HR discussion' : 'e.g. Screening call'} maxLength={60} onEnter={addRound} />
              <button type="button" className="btn btn-sm" disabled={!newRound.trim()} onClick={addRound}><Plus size={14} /> Add</button>
            </div>
          )}
          {rounds.length === 0 && <div className="jo-chips">{['Screening', 'Technical', 'HR'].map((s) => <button key={s} type="button" className="round-pick" onClick={() => setRounds((x) => [...x, s])}>+ {s}</button>)}</div>}
        </section>
      </div>
    </Modal>
  );
}
