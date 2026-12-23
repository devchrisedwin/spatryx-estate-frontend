import { useEffect, useState, type ReactNode } from 'react';
import { Save } from 'lucide-react';
import { errorMessage, request } from '../lib/api';
import {
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
  Tabs,
  Textarea,
  formatMoney,
  titleCase,
  useToast,
} from '../components/ui';

type TabValue = 'app' | 'listings' | 'payments' | 'verification' | 'sms';

export function SettingsPage() {
  const [tab, setTab] = useState<TabValue>('app');
  return (
    <>
      <PageHeader title="Settings" subtitle="Platform configuration for the mobile app and operations." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'app', label: 'App' },
          { value: 'listings', label: 'Listings' },
          { value: 'payments', label: 'Payments' },
          { value: 'verification', label: 'Verification' },
          { value: 'sms', label: 'SMS' },
        ]}
      />
      {tab === 'app' ? <AppSettings /> : null}
      {tab === 'listings' ? <ListingSettings /> : null}
      {tab === 'payments' ? <PaymentSettings /> : null}
      {tab === 'verification' ? <VerificationSettings /> : null}
      {tab === 'sms' ? <SmsSettings /> : null}
    </>
  );
}

function Section({ children, onSave, busy, disabled }: { children: ReactNode; onSave: () => void; busy: boolean; disabled?: boolean }) {
  return (
    <Card>
      <div className="stack">
        {children}
        <div>
          <Button loading={busy} disabled={disabled} onClick={onSave}><Save size={15} /> Save changes</Button>
        </div>
      </div>
    </Card>
  );
}

function useSection<T>(url: string) {
  const { notify } = useToast();
  const [value, setValue] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const result = await request<T>({ method: 'GET', url });
      setValue(result.data);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  async function save(data: T) {
    setBusy(true);
    try {
      const result = await request<T>({ method: 'PUT', url, data });
      setValue(result.data);
      notify('Settings saved');
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return { value, setValue, busy, save };
}

interface AppConfig {
  minVersions: { ios: string; android: string };
  latestVersions: { ios: string; android: string };
  forceUpdate: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  supportPhone: string;
  supportEmail: string;
  featureFlags: Record<string, boolean>;
}

function AppSettings() {
  const { value, setValue, busy, save } = useSection<AppConfig>('/settings/app');

  function patch(partial: Partial<AppConfig>) {
    if (value) setValue({ ...value, ...partial });
  }

  if (!value) return <Card><span className="spinner dark" /> Loading…</Card>;
  return (
    <Section busy={busy} onSave={() => void save(value)}>
      <h3>App versions</h3>
      <div className="form-grid">
        <Field label="Minimum iOS"><Input value={value.minVersions.ios} onChange={(e) => patch({ minVersions: { ...value.minVersions, ios: e.target.value } })} /></Field>
        <Field label="Minimum Android"><Input value={value.minVersions.android} onChange={(e) => patch({ minVersions: { ...value.minVersions, android: e.target.value } })} /></Field>
        <Field label="Latest iOS"><Input value={value.latestVersions.ios} onChange={(e) => patch({ latestVersions: { ...value.latestVersions, ios: e.target.value } })} /></Field>
        <Field label="Latest Android"><Input value={value.latestVersions.android} onChange={(e) => patch({ latestVersions: { ...value.latestVersions, android: e.target.value } })} /></Field>
      </div>
      <label className="checkbox"><input type="checkbox" checked={value.forceUpdate} onChange={(e) => patch({ forceUpdate: e.target.checked })} /> Force app update</label>

      <h3>Maintenance</h3>
      <label className="checkbox"><input type="checkbox" checked={value.maintenanceMode} onChange={(e) => patch({ maintenanceMode: e.target.checked })} /> Maintenance mode</label>
      <Field label="Maintenance message"><Textarea rows={2} value={value.maintenanceMessage} onChange={(e) => patch({ maintenanceMessage: e.target.value })} /></Field>

      <h3>Support contact</h3>
      <div className="form-grid">
        <Field label="Support phone"><Input value={value.supportPhone} onChange={(e) => patch({ supportPhone: e.target.value })} /></Field>
        <Field label="Support email"><Input type="email" value={value.supportEmail} onChange={(e) => patch({ supportEmail: e.target.value })} /></Field>
      </div>

      <h3>Feature flags</h3>
      <div className="flag-grid">
        {Object.entries(value.featureFlags).map(([key, enabled]) => (
          <label key={key} className="checkbox">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => patch({ featureFlags: { ...value.featureFlags, [key]: e.target.checked } })}
            />
            {titleCase(key)}
          </label>
        ))}
      </div>
    </Section>
  );
}

interface ListingSettingsConfig {
  reviewFirstNListings: number;
  minPhotos: number;
  maxPhotos: number;
  listingDurationDays: number;
  featuredPriceKobo: number;
  featuredDurationDays: number;
}

function ListingSettings() {
  const { value, setValue, busy, save } = useSection<ListingSettingsConfig>('/settings/listings');
  if (!value) return <Card><span className="spinner dark" /> Loading…</Card>;
  return (
    <Section busy={busy} onSave={() => void save(value)}>
      <div className="form-grid">
        <Field label="Review first N listings"><Input type="number" min={0} value={value.reviewFirstNListings} onChange={(e) => setValue({ ...value, reviewFirstNListings: Number(e.target.value) })} /></Field>
        <Field label="Minimum photos"><Input type="number" min={1} value={value.minPhotos} onChange={(e) => setValue({ ...value, minPhotos: Number(e.target.value) })} /></Field>
        <Field label="Maximum photos"><Input type="number" min={1} value={value.maxPhotos} onChange={(e) => setValue({ ...value, maxPhotos: Number(e.target.value) })} /></Field>
        <Field label="Listing duration (days)"><Input type="number" min={1} value={value.listingDurationDays} onChange={(e) => setValue({ ...value, listingDurationDays: Number(e.target.value) })} /></Field>
        <Field label="Featured price (kobo)" hint={formatMoney(value.featuredPriceKobo)}><Input type="number" min={0} value={value.featuredPriceKobo} onChange={(e) => setValue({ ...value, featuredPriceKobo: Number(e.target.value) })} /></Field>
        <Field label="Featured duration (days)"><Input type="number" min={1} value={value.featuredDurationDays} onChange={(e) => setValue({ ...value, featuredDurationDays: Number(e.target.value) })} /></Field>
      </div>
    </Section>
  );
}

interface PaymentSettingsConfig {
  escrowAutoReleaseDays: number;
  minWithdrawalKobo: number;
  approvalMode: 'AUTO' | 'MANUAL';
  paystackFeeBearer: 'CUSTOMER' | 'PLATFORM' | 'SUBACCOUNT';
}

function PaymentSettings() {
  const { value, setValue, busy, save } = useSection<PaymentSettingsConfig>('/settings/payments');
  if (!value) return <Card><span className="spinner dark" /> Loading…</Card>;
  return (
    <Section busy={busy} onSave={() => void save(value)}>
      <div className="form-grid">
        <Field label="Escrow auto-release (days)"><Input type="number" min={1} value={value.escrowAutoReleaseDays} onChange={(e) => setValue({ ...value, escrowAutoReleaseDays: Number(e.target.value) })} /></Field>
        <Field label="Minimum withdrawal (kobo)" hint={formatMoney(value.minWithdrawalKobo)}><Input type="number" min={0} value={value.minWithdrawalKobo} onChange={(e) => setValue({ ...value, minWithdrawalKobo: Number(e.target.value) })} /></Field>
        <Field label="Withdrawal approval">
          <Select value={value.approvalMode} onChange={(e) => setValue({ ...value, approvalMode: e.target.value as PaymentSettingsConfig['approvalMode'] })}>
            <option value="MANUAL">Manual</option>
            <option value="AUTO">Automatic</option>
          </Select>
        </Field>
        <Field label="Paystack fee bearer">
          <Select value={value.paystackFeeBearer} onChange={(e) => setValue({ ...value, paystackFeeBearer: e.target.value as PaymentSettingsConfig['paystackFeeBearer'] })}>
            <option value="CUSTOMER">Customer</option>
            <option value="PLATFORM">Platform</option>
            <option value="SUBACCOUNT">Subaccount</option>
          </Select>
        </Field>
      </div>
    </Section>
  );
}

interface VerificationSettingsConfig {
  acceptedIdTypes: string[];
  slaHours: number;
}

function VerificationSettings() {
  const { value, setValue, busy, save } = useSection<VerificationSettingsConfig>('/settings/verification');
  const [idTypes, setIdTypes] = useState('');
  useEffect(() => {
    if (value) setIdTypes(value.acceptedIdTypes.join(', '));
  }, [value]);
  if (!value) return <Card><span className="spinner dark" /> Loading…</Card>;
  return (
    <Section busy={busy} onSave={() => void save({ ...value, acceptedIdTypes: idTypes.split(',').map((item) => item.trim()).filter(Boolean) })}>
      <Field label="SLA (hours)"><Input type="number" min={1} value={value.slaHours} onChange={(e) => setValue({ ...value, slaHours: Number(e.target.value) })} /></Field>
      <Field label="Accepted ID types" hint="Comma-separated, e.g. NIN, DRIVERS_LICENSE, INTERNATIONAL_PASSPORT"><Input value={idTypes} onChange={(e) => setIdTypes(e.target.value)} /></Field>
    </Section>
  );
}

interface SmsSettingsConfig {
  otpLength: number;
  otpExpiryMinutes: number;
  rateLimitPerHour: number;
  provider: string;
}

function SmsSettings() {
  const { value, setValue, busy, save } = useSection<SmsSettingsConfig>('/settings/sms');
  if (!value) return <Card><span className="spinner dark" /> Loading…</Card>;
  return (
    <Section busy={busy} onSave={() => void save(value)}>
      <div className="form-grid">
        <Field label="OTP length"><Input type="number" min={4} max={8} value={value.otpLength} onChange={(e) => setValue({ ...value, otpLength: Number(e.target.value) })} /></Field>
        <Field label="OTP expiry (minutes)"><Input type="number" min={1} value={value.otpExpiryMinutes} onChange={(e) => setValue({ ...value, otpExpiryMinutes: Number(e.target.value) })} /></Field>
        <Field label="Rate limit / hour"><Input type="number" min={1} value={value.rateLimitPerHour} onChange={(e) => setValue({ ...value, rateLimitPerHour: Number(e.target.value) })} /></Field>
        <Field label="Provider"><Input value={value.provider} onChange={(e) => setValue({ ...value, provider: e.target.value })} /></Field>
      </div>
    </Section>
  );
}
