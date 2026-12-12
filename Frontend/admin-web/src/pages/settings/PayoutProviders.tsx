import { useEffect, useState, type FormEvent } from 'react';
import { Plug, Save } from 'lucide-react';
import { SelectField, TextField, Toggle } from '../../components/Field';
import { Banner, Card, PageHeader } from '../../components/Page';
import { Async } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { API_BASE_URL } from '../../config/api';
import { useAuth } from '../../core/auth';
import { useApi } from '../../core/useApi';
import { fieldErrors } from '../../core/helpers';
import type { FieldErrors } from '../../models/common';
import { configurationDetail, directPaySettings, saveConfiguration, testConfiguration } from '../../services/disbursements';
import type { DirectPaySettings } from '../../services/disbursements';
import { resetPayOptions } from '../../components/usePayOptions';
import { explain } from '../../core/helpers';
import { fmtDateTime } from '../../core/format';
import type { PayoutConfiguration, PayoutProvider, SavedPayoutConfiguration } from '../../services/disbursements';

const providers = [
  { value: 'RAZORPAYX', label: 'RazorpayX' },
  { value: 'CASHFREE', label: 'Cashfree' },
];
const providerName = (provider: PayoutProvider) => providers.find((item) => item.value === provider)?.label ?? provider;
const emptyCredentials = {
  api_key: '',
  api_secret: '',
  webhook_secret: '',
  account_number: '',
  connection_test_beneficiary_id: '',
};

export default function PayoutProviders() {
  const { profile, org } = useAuth();
  return <ProviderSettings key={profile?.organization?.id} organization={org?.organization_name} />;
}

function ProviderSettings({ organization }: { organization?: string }) {
  const toast = useToast();
  const [tick, setTick] = useState(0);
  const [form, setForm] = useState<PayoutConfiguration>({
    provider: 'RAZORPAYX',
    sandbox: true,
    ...emptyCredentials,
  });
  const detail = useApi(configurationDetail);
  const [savedAfterSave, setSavedAfterSave] = useState<SavedPayoutConfiguration | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState<'save' | 'test' | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const saved = savedAfterSave ?? (detail.data?.configured ? detail.data : null);
  useEffect(() => {
    const configuration = detail.data;
    if (configuration?.configured) {
      setForm((current) => ({ ...current, provider: configuration.provider, sandbox: configuration.sandbox }));
    }
  }, [detail.data]);

  const cashfree = form.provider === 'CASHFREE';
  const webhookUrl = saved?.webhook_path
    ? new URL(saved.webhook_path, new URL(API_BASE_URL, window.location.origin)).href
    : '';

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const requiredFields = Object.keys(emptyCredentials) as (keyof typeof emptyCredentials)[];
    const missing: FieldErrors = {};
    for (const key of requiredFields) {
      if (key === 'connection_test_beneficiary_id' && !cashfree) continue;
      if (!form[key]?.trim()) missing[key] = 'Required.';
    }
    setErrors(missing);
    if (Object.keys(missing).length) return;
    if (!form.sandbox && !window.confirm('Save live payout credentials for this organization? This replaces its active payout configuration.')) return;

    setBusy('save');
    setFeedback(null);
    setErrors({});
    const result = await saveConfiguration({
      provider: form.provider,
      sandbox: form.sandbox,
      api_key: form.api_key.trim(),
      api_secret: form.api_secret.trim(),
      webhook_secret: form.webhook_secret.trim(),
      account_number: form.account_number.trim(),
      ...(cashfree ? { connection_test_beneficiary_id: form.connection_test_beneficiary_id?.trim() } : {}),
    });
    setBusy(null);
    if (!result.ok || !result.data) {
      setErrors(fieldErrors(result));
      setFeedback({ kind: 'error', message: result.message || 'Could not save the payout configuration.' });
      return;
    }
    setSavedAfterSave(result.data);
    setForm((current) => ({ ...current, ...emptyCredentials }));
    setFeedback({ kind: 'success', message: 'Payout configuration saved.' });
  }

  async function test() {
    if (busy || !saved) return;
    setBusy('test');
    setFeedback(null);
    const result = await testConfiguration();
    setBusy(null);
    if (result.ok) { resetPayOptions(); setTick((n) => n + 1); }
    setFeedback(result.ok ? {
      kind: 'success',
      message: result.data?.provider
        ? `${providerName(result.data.provider)} connection verified.`
        : 'Connection verified.',
    } : { kind: 'error', message: result.message || 'Connection test failed.' });
  }

  const credential = (key: keyof typeof emptyCredentials, label: string, hidden = true) => (
    <TextField label={label} type={hidden ? 'password' : 'text'} autoComplete="off" required
      disabled={!!busy} value={form[key] ?? ''} error={errors[key]}
      onChange={(value) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: '' }));
      }} />
  );

  return (
    <div className="stack">
      <PageHeader title="Payout Provider"
        subtitle={organization ? `Manage Direct Pay for ${organization}.` : 'Manage Direct Pay for the active organization.'} />
      <Async loading={detail.loading} error={detail.error} hasData={!!detail.data} onRetry={detail.retry}>
        {!saved && <Banner>No payout provider is configured for this organization.</Banner>}
        <Card>
          <form className="stack" onSubmit={save} autoComplete="off">
            <h3>Provider configuration</h3>
            <div className="form-2">
              <SelectField label="Provider" required allowEmpty={false} disabled={!!busy}
                options={providers} value={form.provider} error={errors.provider}
                onChange={(provider) => {
                  setForm((current) => ({ ...current, ...emptyCredentials, provider: provider as PayoutProvider }));
                  setErrors({});
                }} />
              <Toggle label="Sandbox mode" checked={form.sandbox} disabled={!!busy}
                hint="Use test credentials to verify the connection before enabling live payouts."
                onChange={(sandbox) => setForm((current) => ({ ...current, sandbox }))} />
            </div>
            {!form.sandbox && <Banner kind="warn">Live mode can send real payouts once enabled on the server.</Banner>}
            <div className="form-2">
              {credential('api_key', cashfree ? 'Client ID' : 'API key')}
              {credential('api_secret', cashfree ? 'Client secret' : 'API secret')}
              {credential('webhook_secret', 'Webhook secret')}
              {credential('account_number', cashfree ? 'Fund source ID' : 'Debit account number')}
              {cashfree && credential('connection_test_beneficiary_id', 'Test beneficiary ID', false)}
            </div>
            <p className="muted small">Saving replaces the active configuration. The connection test uses the saved configuration for this organization.</p>
            <div className="actions">
              <button className="btn btn-primary" type="submit" disabled={!!busy}><Save size={16} />{busy === 'save' ? 'Saving…' : 'Save configuration'}</button>
              <button className="btn" type="button" disabled={!!busy || !saved} onClick={test}><Plug size={16} />{busy === 'test' ? 'Testing…' : 'Test connection'}</button>
            </div>
            {feedback && <div aria-live="polite"><Banner kind={feedback.kind}>{feedback.message}</Banner></div>}
          </form>
        </Card>
        {saved && <Card>
          <div className="stack">
            <h3>Active provider · {providerName(saved.provider)} · {saved.sandbox ? 'Sandbox' : 'Live'}</h3>
            {webhookUrl && <>
              <p className="muted small">Register this webhook URL with your payment provider. Keep previous URLs active while their payouts are pending.</p>
              <div className="input-wrap"><input className="input" aria-label="Webhook URL" readOnly value={webhookUrl} onFocus={(event) => event.target.select()} /></div>
              <div className="actions">
                <button className="btn" type="button" onClick={async () => {
                  try { await navigator.clipboard.writeText(webhookUrl); toast.ok('Webhook URL copied.'); }
                  catch { toast.err('Select the webhook URL to copy it manually.'); }
                }}>Copy webhook URL</button>
              </div>
            </>}
          </div>
        </Card>}
        <DirectPaySwitches key={tick} />
      </Async>
    </div>
  );
}

const PAY_TYPES: { key: keyof Omit<DirectPaySettings, 'provider_configured' | 'provider_verified' | 'updated_at'>; label: string; hint: string }[] = [
  { key: 'salary', label: 'Salary', hint: 'Pay runs: “Direct pay” on payslips and bulk pay.' },
  { key: 'reimbursement', label: 'Reimbursements', hint: 'Approved expense claims from employees.' },
  { key: 'expense', label: 'Company expenses', hint: 'Bills to vendors.' },
  { key: 'recurring_expense', label: 'Recurring expenses', hint: 'Rent, subscriptions and other repeating bills.' },
  { key: 'settlement', label: 'Full & final settlements', hint: 'The net amount owed to an employee who is leaving.' },
  { key: 'loan', label: 'Loans and salary advances', hint: 'Paying out an approved loan or advance to the employee.' },
];

/** Batch 33: direct pay is switched on per payment type. Manual pay ("record a payment made outside") always stays available. */
function DirectPaySwitches() {
  const toast = useToast();
  const { can } = useAuth();
  const q = useApi(() => directPaySettings(), []);
  const [busy, setBusy] = useState(false);
  if (!can('disbursement.configure') || q.error) return null;
  const st = q.data;
  const ready = !!st?.provider_configured && !!st?.provider_verified;
  async function flip(key: string, value: boolean) {
    setBusy(true);
    const r = await directPaySettings({ [key]: value });
    setBusy(false);
    if (!r.ok) { toast.err(explain(r)); return; }
    toast.result(r); resetPayOptions(); q.reload();
  }
  return <Card>
    <div className="stack">
      <div><h3 style={{ margin: 0 }}>Direct pay for each payment type</h3>
        <p className="muted small" style={{ margin: '4px 0 0' }}>Turn on the types you want to pay through the provider. Where it is off, people only see “Record manual payment”.</p></div>
      {st && !ready && <Banner kind="info">Save the provider above and press “Test connection” first. Direct pay can be turned on only after the connection test passes.</Banner>}
      {st && <div className="pay-switches">
        {PAY_TYPES.map((t) => <Toggle key={t.key} label={t.label} hint={t.hint} checked={!!st[t.key]} disabled={busy || (!ready && !st[t.key])} onChange={(v) => void flip(t.key, v)} />)}
      </div>}
      {st?.updated_at && <div className="small muted">Last changed {fmtDateTime(st.updated_at)}</div>}
    </div>
  </Card>;
}
