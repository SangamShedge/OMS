import { useEffect, useState } from 'react';
import { useLeaveGuard } from '../../components/SaveBar';
import { ContactRound, IdCard, Info, Save, ShieldCheck, UserRound } from 'lucide-react';
import { PageHeader, Card } from '../../components/Page';
import { Async, EmptyState } from '../../components/EmptyState';
import { FileLink } from '../../components/FileLink';
import { EmployeeOverview } from '../employees/EmployeeOverview';
import { useApi } from '../../core/useApi';
import * as employees from '../../services/employees';
import { TextField } from '../../components/Field';
import { PhotoPicker } from '../../components/FileUpload';
import { Avatar } from '../../components/Avatar';
import { ToneBadge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { useAuth } from '../../core/auth';
import { fieldErrors } from '../../core/helpers';
import { fmtDate } from '../../core/format';
import { checkEmail, checkMobile, checkName, compact } from '../../core/validate';
import type { FieldErrors } from '../../models/common';
import * as accounts from '../../services/accounts';
import './settings.css';

export default function MyProfile() {
  const { profile, org, refresh } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [first, setFirst] = useState(''); const [last, setLast] = useState('');
  const [email, setEmail] = useState(''); const [mobile, setMobile] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({}); const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'account' | 'employee'>('account');
  const emp = profile?.employee ?? null;
  const showEmployee = view === 'employee' && Boolean(emp);
  // the full employee record comes from employees/my-profile/ (only for accounts that have one)
  const mine = useApi(() => (emp ? employees.myEmployeeProfile() : Promise.resolve({ ok: true, status: 200, message: '', data: null, errors: {}, raw: {} })), [emp?.id]);

  useEffect(() => {
    if (!profile) return;
    setFirst(profile.first_name); setLast(profile.last_name); setEmail(profile.email ?? ''); setMobile(profile.mobile ?? '');
  }, [profile]);

  // queued: warn before leaving with an unsaved name, contact or new photo
  const dirty = !!profile && (!!photo || first !== profile.first_name || last !== profile.last_name || (!emp && (email !== (profile.email ?? '') || mobile !== (profile.mobile ?? ''))));
  useLeaveGuard(dirty, 'You changed your profile but have not saved it. If you leave now, those changes are lost.');

  async function save() {
    const e = compact({
      first_name: checkName(first, 'First name', { required: true }),
      last_name: checkName(last, 'Last name', { required: true }),
      ...(emp ? {} : { email: checkEmail(email, 'Email', { required: true }), mobile: checkMobile(mobile) }),
    });
    setErrs(e);
    if (Object.keys(e).length) { toast.err('Please fix the highlighted fields.'); return; }
    setBusy(true);
    const fields: Record<string, string> = { first_name: first.trim(), last_name: last.trim() };
    if (!emp) { fields.email = email.trim(); fields.mobile = mobile.trim(); }
    const r = await accounts.updateMyProfile(fields, photo);
    setBusy(false);
    toast.result(r);
    if (!r.ok) { setErrs(fieldErrors(r)); return; }
    setPhoto(null); await refresh();
  }

  async function removePicture() {
    if (!(await confirm({ title: 'Remove picture', message: 'Remove your profile picture? Your initials show instead. You can add a new one any time.', confirmText: 'Remove', danger: true }))) return;
    setBusy(true);
    const r = await accounts.updateMyProfile({ remove_profile_photo: true });
    setBusy(false);
    toast.result(r);
    if (r.ok) await refresh();
  }

  const name = profile ? `${profile.first_name} ${profile.last_name}`.trim() || profile.username : '';
  const roleLabel = profile?.is_org_owner ? 'Organization owner' : profile?.access_role?.name ?? profile?.account_role ?? '';

  return (
    <div className="profile-page">
      <PageHeader title="My profile" />
      {emp && (
        <div className="segmented profile-views" role="group" aria-label="Profile view">
          <button type="button" className={showEmployee ? '' : 'active'} aria-pressed={!showEmployee} onClick={() => setView('account')}>
            <UserRound size={16} aria-hidden="true" />Account
          </button>
          <button type="button" className={showEmployee ? 'active' : ''} aria-pressed={showEmployee} onClick={() => setView('employee')}>
            <IdCard size={16} aria-hidden="true" />Employee profile
          </button>
        </div>
      )}
      {!showEmployee && <div className="stack">
        <Card className="profile-identity profile-account-identity">
          <PhotoPicker name={name} currentUrl={profile?.profile_photo} file={photo} onChange={setPhoto} size={72} disabled={busy} onRemove={() => void removePicture()}>
            <div className="profile-identity-copy">
              <h2>{name}</h2>
              {profile?.username && <p className="profile-username">@{profile.username}</p>}
              <div className="profile-identity-meta">
                {roleLabel && <ToneBadge tone="info"><ShieldCheck size={13} aria-hidden="true" /> {roleLabel}</ToneBadge>}
                {org && <span>{org.organization_name}</span>}
              </div>
            </div>
          </PhotoPicker>
        </Card>
        <Card className="profile-account" flush>
          <form noValidate onSubmit={(event) => { event.preventDefault(); if (!busy) void save(); }}>
            <div className="profile-account-heading"><h2>Account details</h2></div>
            <section className="profile-section" aria-labelledby="profile-name-heading">
              <div className="profile-section-heading">
                <UserRound size={18} aria-hidden="true" /><h3 id="profile-name-heading">Name</h3>
              </div>
              <div className="profile-fields">
                <TextField label="First name" kind="name" maxLength={50} value={first} onChange={setFirst} error={errs.first_name} required />
                <TextField label="Last name" kind="name" maxLength={50} value={last} onChange={setLast} error={errs.last_name} required />
              </div>
            </section>
            <section className="profile-section" aria-labelledby="profile-contact-heading">
              <div className="profile-section-heading">
                <ContactRound size={18} aria-hidden="true" />
                <div>
                  <h3 id="profile-contact-heading">Contact details</h3>
                  {emp && <p>Managed by your administrator.</p>}
                </div>
              </div>
              <div className="profile-fields">
                <TextField label="Email" type="email" kind="no-space" value={email} onChange={setEmail} disabled={!!emp} error={errs.email} required={!emp} />
                <TextField label="Mobile" kind="digits" maxLength={10} value={mobile} onChange={setMobile} disabled={!!emp} error={errs.mobile} />
              </div>
            </section>
            <div className="profile-account-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}><Save size={16} aria-hidden="true" />{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </Card>
      </div>}
      {showEmployee && (
        <section className="profile-employee stack" aria-label="Employee profile">
          <Async loading={mine.loading} error={mine.error} hasData={!!mine.data} onRetry={mine.retry}>
            {mine.data && <>
              <Card className="profile-identity profile-employee-identity">
                <Avatar name={mine.data.full_name ?? name} src={mine.data.profile_photo} size={72} zoom />
                <div className="profile-identity-copy">
                  <h2 id="employee-profile-heading">{mine.data.full_name ?? name}</h2>
                  <p className="profile-username">{[emp?.employee_code, emp?.designation?.name].filter(Boolean).join(' · ')}</p>
                  <p className="attendance-photo-note"><Info size={15} aria-hidden="true" />This photo is used for attendance verification.</p>
                </div>
              </Card>
              <EmployeeOverview e={mine.data} />
              <Card>
                <h3>My documents</h3>
                {(mine.data.documents ?? []).length === 0 ? <EmptyState title="No documents" hint="Documents added by your administrator appear here." /> : (
                  (mine.data.documents ?? []).map((d) => (
                    <div className="doc-line" key={d.id}><FileLink file={d.file}>{d.title}</FileLink><span className="small muted">{fmtDate(d.created_at)}</span></div>
                  ))
                )}
              </Card>
            </>}
          </Async>
        </section>
      )}
    </div>
  );
}
