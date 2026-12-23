import { useState } from 'react';
import { Megaphone, Plus, Send } from 'lucide-react';
import { errorMessage, request } from '../lib/api';
import { usePaginated } from '../lib/usePaginated';
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  Table,
  Tabs,
  Textarea,
  formatDate,
  titleCase,
  useToast,
} from '../components/ui';

type TabValue = 'compose' | 'history' | 'templates';

export function NotificationsPage() {
  const [tab, setTab] = useState<TabValue>('compose');
  return (
    <>
      <PageHeader title="Notifications" subtitle="Broadcast announcements, send targeted messages and manage templates." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'compose', label: 'Compose' },
          { value: 'history', label: 'History' },
          { value: 'templates', label: 'Templates' },
        ]}
      />
      {tab === 'compose' ? <Compose onSent={() => setTab('history')} /> : null}
      {tab === 'history' ? <History /> : null}
      {tab === 'templates' ? <Templates /> : null}
    </>
  );
}

const TYPES = ['SYSTEM', 'LISTING', 'PAYMENT', 'SUBSCRIPTION', 'SERVICE', 'DEAL', 'WALLET', 'CHAT', 'DISPUTE', 'ACCOUNT'];

function Compose({ onSent }: { onSent: () => void }) {
  const { notify } = useToast();
  const [form, setForm] = useState({
    title: '',
    body: '',
    type: 'SYSTEM',
    audience: 'ALL',
    scheduledAt: '',
    segmentRole: '',
    verified: '',
    isPremium: '',
  });
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try {
      const segment =
        form.audience === 'SEGMENT'
          ? {
              ...(form.segmentRole ? { role: form.segmentRole } : {}),
              ...(form.verified ? { verified: form.verified === 'true' } : {}),
              ...(form.isPremium ? { isPremium: form.isPremium === 'true' } : {}),
            }
          : undefined;
      if (form.audience === 'SEGMENT' && (!segment || Object.keys(segment).length === 0)) {
        notify('Add at least one segment filter', 'error');
        setBusy(false);
        return;
      }
      await request({
        method: 'POST',
        url: '/notifications/broadcast',
        data: {
          title: form.title,
          body: form.body,
          type: form.type,
          audience: form.audience,
          ...(segment ? { segment } : {}),
          ...(form.scheduledAt ? { scheduledAt: new Date(form.scheduledAt).toISOString() } : {}),
        },
      });
      notify(form.scheduledAt ? 'Broadcast scheduled' : 'Broadcast sent');
      setForm({ title: '', body: '', type: 'SYSTEM', audience: 'ALL', scheduledAt: '', segmentRole: '', verified: '', isPremium: '' });
      onSent();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="compose-grid">
        <div className="stack">
          <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Announcement title" /></Field>
          <Field label="Message" hint="Keep it short — this appears in-app."><Textarea rows={6} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="Type">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {TYPES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
              </Select>
            </Field>
            <Field label="Audience">
              <Select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                {['ALL', 'AGENTS', 'BUYERS', 'SEGMENT'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
              </Select>
            </Field>
            <Field label="Schedule" hint="Leave empty to send immediately.">
              <Input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
            </Field>
          </div>
          {form.audience === 'SEGMENT' ? (
            <div className="form-grid">
              <Field label="Role">
                <Select value={form.segmentRole} onChange={(e) => setForm({ ...form, segmentRole: e.target.value })}>
                  <option value="">Any</option>
                  <option value="BUYER">Buyers</option>
                  <option value="AGENT">Agents</option>
                </Select>
              </Field>
              <Field label="Verified">
                <Select value={form.verified} onChange={(e) => setForm({ ...form, verified: e.target.value })}>
                  <option value="">Any</option>
                  <option value="true">Verified</option>
                  <option value="false">Unverified</option>
                </Select>
              </Field>
              <Field label="Premium">
                <Select value={form.isPremium} onChange={(e) => setForm({ ...form, isPremium: e.target.value })}>
                  <option value="">Any</option>
                  <option value="true">Premium</option>
                  <option value="false">Standard</option>
                </Select>
              </Field>
            </div>
          ) : null}
          <Button loading={busy} disabled={!form.title || !form.body} onClick={() => void send()}>
            {form.scheduledAt ? <><Plus size={15} /> Schedule broadcast</> : <><Send size={15} /> Send now</>}
          </Button>
        </div>
        <div className="preview-card">
          <span className="preview-label"><Megaphone size={14} /> Preview</span>
          <strong>{form.title || 'Your title here'}</strong>
          <p>{form.body || 'Your message preview will appear here.'}</p>
          <small>{titleCase(form.audience)} · {titleCase(form.type)}</small>
        </div>
      </div>
    </Card>
  );
}

interface BroadcastRow {
  id: string;
  title: string;
  body: string;
  type: string;
  audience: string;
  status: string;
  recipientCount: number;
  deliveredCount: number;
  scheduledAt?: string | null;
  sentAt?: string | null;
  createdAt: string;
  createdByAdmin?: { email: string } | null;
}

function History() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { items, meta, loading, error, refresh } = usePaginated<BroadcastRow>('/notifications/history', {
    ...(status ? { status } : {}),
  }, page);

  async function cancel(row: BroadcastRow) {
    if (!window.confirm('Cancel this scheduled broadcast?')) return;
    try {
      await request({ method: 'DELETE', url: `/notifications/scheduled/${row.id}` });
      notify('Broadcast cancelled');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <Card>
      <div className="toolbar">
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {['SCHEDULED', 'SENT', 'CANCELLED', 'FAILED'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
        </Select>
      </div>
      {error ? <div className="alert alert-error">{error}</div> : null}
      <Table headers={['Title', 'Audience', 'Status', 'Recipients', 'Delivered', 'Scheduled', 'Sent', 'By', 'Actions']} loading={loading} empty="No broadcasts yet.">
        {items.map((row) => (
          <tr key={row.id}>
            <td>
              <div className="cell-stack">
                <strong>{row.title}</strong>
                <span>{row.body.slice(0, 80)}</span>
              </div>
            </td>
            <td>{titleCase(row.audience)}</td>
            <td><StatusBadge value={row.status} /></td>
            <td>{row.recipientCount}</td>
            <td>{row.deliveredCount}</td>
            <td>{formatDate(row.scheduledAt)}</td>
            <td>{formatDate(row.sentAt)}</td>
            <td>{row.createdByAdmin?.email ?? '—'}</td>
            <td>
              {row.status === 'SCHEDULED' ? <Button variant="danger" onClick={() => void cancel(row)}>Cancel</Button> : '—'}
            </td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </Card>
  );
}

interface TemplateRow {
  id: string;
  key: string;
  title: string;
  body: string;
  description?: string | null;
  isActive: boolean;
}

function Templates() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<TemplateRow | null>(null);
  const [form, setForm] = useState({ title: '', body: '', description: '', isActive: true });
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<TemplateRow>('/notification-templates', {}, page);

  function open(row: TemplateRow) {
    setEditing(row);
    setForm({ title: row.title, body: row.body, description: row.description ?? '', isActive: row.isActive });
  }

  async function save() {
    if (!editing) return;
    setBusy(true);
    try {
      await request({
        method: 'PATCH',
        url: `/notification-templates/${editing.key}`,
        data: { title: form.title, body: form.body, description: form.description || null, isActive: form.isActive },
      });
      notify('Template updated');
      setEditing(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Key', 'Title', 'Description', 'Status', 'Actions']} loading={loading} empty="No templates seeded.">
          {items.map((row) => (
            <tr key={row.id}>
              <td className="mono">{row.key}</td>
              <td>
                <div className="cell-stack">
                  <strong>{row.title}</strong>
                  <span>{row.body.slice(0, 80)}</span>
                </div>
              </td>
              <td>{row.description ?? '—'}</td>
              <td><StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td><Button variant="secondary" onClick={() => open(row)}>Edit</Button></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(editing)}
        title={`Edit template — ${editing?.key ?? ''}`}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={busy} disabled={!form.title || !form.body} onClick={() => void save()}>Save</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Body" hint="Use {{placeholders}} as supported by the template."><Textarea rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
          <Field label="Description"><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <label className="checkbox"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
        </div>
      </Modal>
    </>
  );
}
