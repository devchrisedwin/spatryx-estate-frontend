import { useState } from 'react';
import { Plus, RefreshCw, Scale, Wrench } from 'lucide-react';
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
  formatMoney,
  titleCase,
  useToast,
} from '../components/ui';

interface ServiceRow {
  id: string;
  name: string;
  slug: string;
  summary?: string | null;
  basePriceKobo: string;
  currency: string;
  unit?: string | null;
  isActive: boolean;
  category?: { id: string; name: string } | null;
  _count: { requests: number; providerServices: number };
}

interface RequestRow {
  id: string;
  reference: string;
  status: string;
  agreedPriceKobo: string;
  createdAt: string;
  service: { id: string; name: string };
  buyer: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null };
  provider?: { id: string; businessName: string } | null;
  state?: { name: string } | null;
  escrow?: { amountKobo: string; status: string } | null;
}

interface DisputeRow {
  id: string;
  type: string;
  status: string;
  description?: string | null;
  createdAt: string;
  raisedBy: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null };
  against?: { id: string; email?: string | null } | null;
  serviceRequest?: { id: string; reference: string; service: { name: string } } | null;
  deal?: { id: string; reference: string } | null;
  escrow?: { amountKobo: string; status: string } | null;
}

interface ProviderRow {
  id: string;
  businessName: string;
  description?: string | null;
  verificationStatus: string;
  isActive: boolean;
  user?: { email?: string | null; phone?: string | null } | null;
  _count: { services: number; requests: number; reviews: number };
}

type TabValue = 'catalog' | 'requests' | 'disputes' | 'providers';

const REQUEST_STATUSES = ['awaiting_payment', 'paid', 'consultation', 'field_work', 'report_delivered', 'completed', 'disputed', 'cancelled', 'refunded'];

export function ServicesPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState<TabValue>('catalog');

  return (
    <>
      <PageHeader
        title="Services"
        subtitle="Manage the service catalogue, requests, providers and disputes."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'catalog', label: 'Catalogue' },
          { value: 'requests', label: 'Requests' },
          { value: 'disputes', label: 'Disputes' },
          { value: 'providers', label: 'Providers' },
        ]}
      />
      {tab === 'catalog' ? <ServiceCatalog notify={notify} /> : null}
      {tab === 'requests' ? <ServiceRequests notify={notify} /> : null}
      {tab === 'disputes' ? <ServiceDisputes notify={notify} /> : null}
      {tab === 'providers' ? <ServiceProviders notify={notify} /> : null}
    </>
  );
}

function ServiceCatalog({ notify }: { notify: (message: string, tone?: 'success' | 'error') => void }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ServiceRow | null>(null);
  const [form, setForm] = useState({ name: '', summary: '', description: '', basePrice: '', unit: '', isActive: true });
  const [priceForm, setPriceForm] = useState({ price: '', reason: '' });
  const [busy, setBusy] = useState(false);

  const { items, meta, loading, error, refresh } = usePaginated<ServiceRow>('/services', {
    ...(query ? { q: query } : {}),
    ...(active ? { isActive: active } : {}),
  }, page);

  async function createService() {
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: '/services',
        data: {
          name: form.name,
          summary: form.summary || undefined,
          description: form.description || undefined,
          basePriceKobo: String(Math.round(Number(form.basePrice) * 100)),
          ...(form.unit ? { unit: form.unit } : {}),
          isActive: form.isActive,
        },
      });
      notify('Service created');
      setCreating(false);
      setForm({ name: '', summary: '', description: '', basePrice: '', unit: '', isActive: true });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function updatePrice() {
    if (!editing) return;
    setBusy(true);
    try {
      await request({
        method: 'PUT',
        url: `/services/${editing.id}/price`,
        data: { priceKobo: String(Math.round(Number(priceForm.price) * 100)), reason: priceForm.reason },
      });
      notify('Service price updated');
      setEditing(null);
      setPriceForm({ price: '', reason: '' });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: ServiceRow) {
    try {
      if (row.isActive) {
        await request({ method: 'DELETE', url: `/services/${row.id}` });
        notify('Service deactivated');
      } else {
        await request({ method: 'PATCH', url: `/services/${row.id}`, data: { isActive: true } });
        notify('Service activated');
      }
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <form className="search-box" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services" />
          </form>
          <Select value={active} onChange={(event) => { setActive(event.target.value); setPage(1); }}>
            <option value="">All services</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
          <Button onClick={() => setCreating(true)}><Plus size={16} /> New service</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Service', 'Price', 'Category', 'Requests', 'Status', 'Actions']} loading={loading} empty="No services yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>
                <div className="cell-stack">
                  <strong>{row.name}</strong>
                  <span>{row.summary ?? row.slug}</span>
                </div>
              </td>
              <td className="strong">{formatMoney(row.basePriceKobo)}{row.unit ? <small> / {row.unit}</small> : null}</td>
              <td>{row.category?.name ?? '—'}</td>
              <td>{row._count.requests}</td>
              <td><StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td>
                <div className="row-actions">
                  <button className="icon-btn" title="Update price" onClick={() => { setEditing(row); setPriceForm({ price: String(Number(row.basePriceKobo) / 100), reason: '' }); }}>
                    <Wrench size={16} />
                  </button>
                  <Button variant="secondary" onClick={() => void toggle(row)}>{row.isActive ? 'Deactivate' : 'Activate'}</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={creating}
        title="Create service"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button loading={busy} disabled={!form.name || !form.basePrice} onClick={() => void createService()}>Create</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Summary"><Input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></Field>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="Base price (₦)"><Input type="number" min="0" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} /></Field>
            <Field label="Unit"><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="e.g. per report" /></Field>
          </div>
          <label className="checkbox"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
        </div>
      </Modal>

      <Modal
        open={Boolean(editing)}
        title={`Update price — ${editing?.name ?? ''}`}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={busy} disabled={!priceForm.price || priceForm.reason.trim().length < 3} onClick={() => void updatePrice()}>Save price</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="New base price (₦)"><Input type="number" min="0" value={priceForm.price} onChange={(e) => setPriceForm({ ...priceForm, price: e.target.value })} /></Field>
          <Field label="Reason" hint="Recorded in the audit log."><Textarea rows={3} value={priceForm.reason} onChange={(e) => setPriceForm({ ...priceForm, reason: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}

function ServiceRequests({ notify }: { notify: (message: string, tone?: 'success' | 'error') => void }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [updating, setUpdating] = useState<RequestRow | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<RequestRow>('/service-requests', {
    ...(status ? { status } : {}),
  }, page);

  async function updateStatus() {
    if (!updating) return;
    setBusy(true);
    try {
      await request({
        method: 'PATCH',
        url: `/service-requests/${updating.id}/status`,
        data: { status: newStatus, ...(note ? { note } : {}) },
      });
      notify('Request status updated');
      setUpdating(null);
      setNote('');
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
        <div className="toolbar">
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {REQUEST_STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Button variant="secondary" onClick={() => void refresh()}><RefreshCw size={15} /> Refresh</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Reference', 'Service', 'Buyer', 'Provider', 'Amount', 'Status', 'Created', 'Actions']} loading={loading} empty="No service requests yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td className="mono">{row.reference}</td>
              <td>{row.service.name}</td>
              <td>{`${row.buyer.firstName ?? ''} ${row.buyer.lastName ?? ''}`.trim() || row.buyer.email}</td>
              <td>{row.provider?.businessName ?? '—'}</td>
              <td className="strong">{formatMoney(row.agreedPriceKobo)}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>{formatDate(row.createdAt, false)}</td>
              <td>
                <Button variant="secondary" onClick={() => { setUpdating(row); setNewStatus(row.status.toLowerCase()); }}>Update</Button>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(updating)}
        title="Update request status"
        onClose={() => setUpdating(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setUpdating(null)}>Cancel</Button>
            <Button loading={busy} onClick={() => void updateStatus()}>Save</Button>
          </>
        }
      >
        <div className="stack">
          <p className="muted">Request <span className="mono">{updating?.reference}</span></p>
          <Field label="Status">
            <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
              {REQUEST_STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </Field>
          <Field label="Note"><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </Modal>
    </>
  );
}

function ServiceDisputes({ notify }: { notify: (message: string, tone?: 'success' | 'error') => void }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [resolving, setResolving] = useState<DisputeRow | null>(null);
  const [action, setAction] = useState<'release' | 'refund' | 'partial'>('release');
  const [notes, setNotes] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<DisputeRow>('/disputes', {
    ...(status ? { status } : {}),
  }, page);

  async function resolve() {
    if (!resolving) return;
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: `/disputes/${resolving.id}/resolve`,
        data: {
          action,
          notes,
          ...(action === 'partial' && amount ? { amountKobo: String(Math.round(Number(amount) * 100)) } : {}),
        },
      });
      notify('Dispute resolved');
      setResolving(null);
      setNotes('');
      setAmount('');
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
        <div className="toolbar">
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {['OPEN', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED', 'REJECTED'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Type', 'Raised by', 'Against', 'Reference', 'Escrow', 'Status', 'Created', 'Actions']} loading={loading} empty="No disputes raised.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>{titleCase(row.type)}</td>
              <td>{row.raisedBy.email ?? row.raisedBy.id.slice(0, 8)}</td>
              <td>{row.against?.email ?? '—'}</td>
              <td className="mono">{row.serviceRequest?.reference ?? row.deal?.reference ?? '—'}</td>
              <td>{row.escrow ? formatMoney(row.escrow.amountKobo) : '—'}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>{formatDate(row.createdAt, false)}</td>
              <td>
                {['OPEN', 'UNDER_REVIEW', 'ESCALATED'].includes(row.status) ? (
                  <Button variant="secondary" onClick={() => { setResolving(row); setAction('release'); setNotes(''); setAmount(''); }}>
                    <Scale size={15} /> Resolve
                  </Button>
                ) : '—'}
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(resolving)}
        title="Resolve dispute"
        onClose={() => setResolving(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolving(null)}>Cancel</Button>
            <Button loading={busy} disabled={notes.trim().length < 3} onClick={() => void resolve()}>Resolve</Button>
          </>
        }
      >
        <div className="stack">
          {resolving?.description ? <div className="alert alert-info">{resolving.description}</div> : null}
          <Field label="Decision">
            <Select value={action} onChange={(e) => setAction(e.target.value as typeof action)}>
              <option value="release">Release to provider</option>
              <option value="refund">Refund buyer</option>
              <option value="partial">Partial split</option>
            </Select>
          </Field>
          {action === 'partial' ? (
            <Field label="Amount to release (₦)"><Input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          ) : null}
          <Field label="Resolution notes"><Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
      </Modal>
    </>
  );
}

function ServiceProviders({ notify }: { notify: (message: string, tone?: 'success' | 'error') => void }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ businessName: '', description: '', userId: '' });
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<ProviderRow>('/service-providers', {
    ...(query ? { q: query } : {}),
  }, page);

  async function create() {
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: '/service-providers',
        data: {
          businessName: form.businessName,
          ...(form.description ? { description: form.description } : {}),
          ...(form.userId ? { userId: form.userId } : {}),
        },
      });
      notify('Provider created');
      setCreating(false);
      setForm({ businessName: '', description: '', userId: '' });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function setVerification(row: ProviderRow, verificationStatus: string) {
    try {
      await request({ method: 'PATCH', url: `/service-providers/${row.id}`, data: { verificationStatus } });
      notify('Provider updated');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <form className="search-box" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search providers" />
          </form>
          <Button onClick={() => setCreating(true)}><Plus size={16} /> New provider</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Business', 'Contact', 'Services', 'Requests', 'Verification', 'Active', 'Actions']} loading={loading} empty="No providers yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td><strong>{row.businessName}</strong></td>
              <td>{row.user?.email ?? row.user?.phone ?? '—'}</td>
              <td>{row._count.services}</td>
              <td>{row._count.requests}</td>
              <td><StatusBadge value={row.verificationStatus} /></td>
              <td><StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td>
                <Select
                  value={row.verificationStatus}
                  onChange={(e) => void setVerification(row, e.target.value)}
                >
                  {['UNVERIFIED', 'PENDING', 'APPROVED', 'REJECTED', 'NEEDS_MORE_INFO'].map((value) => (
                    <option key={value} value={value}>{titleCase(value)}</option>
                  ))}
                </Select>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={creating}
        title="New service provider"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button loading={busy} disabled={form.businessName.trim().length < 2} onClick={() => void create()}>Create</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Business name"><Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></Field>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Linked user ID" hint="Optional UUID of an existing user account."><Input value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}
