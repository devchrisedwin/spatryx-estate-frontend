import { useState } from 'react';
import { Plus } from 'lucide-react';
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
  formatDate,
  titleCase,
  useToast,
} from '../components/ui';

type TabValue = 'staff' | 'audit';

export function StaffPage() {
  const [tab, setTab] = useState<TabValue>('staff');
  return (
    <>
      <PageHeader title="Staff & Audit" subtitle="Invite team members, manage roles and review the audit trail." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'staff', label: 'Staff' },
          { value: 'audit', label: 'Audit logs' },
        ]}
      />
      {tab === 'staff' ? <Staff /> : null}
      {tab === 'audit' ? <AuditLogs /> : null}
    </>
  );
}

const ROLES = ['SUPER_ADMIN', 'VERIFICATION_OFFICER', 'SUPPORT_AGENT', 'FINANCE', 'CONTENT_MANAGER', 'OPERATIONS'];
const STATUSES = ['ACTIVE', 'SUSPENDED', 'DISABLED'];

interface StaffRow {
  id: string;
  email: string;
  role: string;
  status: string;
  firstName?: string | null;
  lastName?: string | null;
  twoFactorEnabled: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

function Staff() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [createForm, setCreateForm] = useState({ email: '', password: '', role: 'SUPPORT_AGENT', firstName: '', lastName: '' });
  const [editForm, setEditForm] = useState({ role: 'SUPPORT_AGENT', status: 'ACTIVE' });

  const { items, meta, loading, error, refresh } = usePaginated<StaffRow>('/staff', {
    ...(q ? { q } : {}),
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
  }, page);

  async function create() {
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: '/staff',
        data: {
          email: createForm.email,
          password: createForm.password,
          role: createForm.role,
          ...(createForm.firstName ? { firstName: createForm.firstName } : {}),
          ...(createForm.lastName ? { lastName: createForm.lastName } : {}),
        },
      });
      notify('Staff member created');
      setCreating(false);
      setCreateForm({ email: '', password: '', role: 'SUPPORT_AGENT', firstName: '', lastName: '' });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  function openEdit(row: StaffRow) {
    setEditing(row);
    setEditForm({ role: row.role, status: row.status });
  }

  async function saveEdit() {
    if (!editing) return;
    setBusy(true);
    try {
      await request({ method: 'PATCH', url: `/staff/${editing.id}`, data: editForm });
      notify('Staff member updated');
      setEditing(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: StaffRow) {
    if (!window.confirm(`Remove ${row.email} from staff?`)) return;
    try {
      await request({ method: 'DELETE', url: `/staff/${row.id}` });
      notify('Staff member removed');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <Input placeholder="Search name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <Select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            {ROLES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <div className="toolbar-spacer" />
          <Button onClick={() => setCreating(true)}><Plus size={15} /> Add staff</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Name', 'Email', 'Role', 'Status', '2FA', 'Last login', 'Created', 'Actions']} loading={loading} empty="No staff accounts.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>{[row.firstName, row.lastName].filter(Boolean).join(' ') || '—'}</td>
              <td>{row.email}</td>
              <td>{titleCase(row.role)}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>{row.twoFactorEnabled ? 'On' : 'Off'}</td>
              <td>{formatDate(row.lastLoginAt)}</td>
              <td>{formatDate(row.createdAt)}</td>
              <td>
                <div className="row-actions">
                  <Button variant="secondary" onClick={() => openEdit(row)}>Edit</Button>
                  <Button variant="danger" onClick={() => void remove(row)}>Remove</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={creating}
        title="Add staff member"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button
              loading={busy}
              disabled={!createForm.email || createForm.password.length < 8}
              onClick={() => void create()}
            >
              Create
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Email"><Input type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} /></Field>
          <Field label="Temporary password" hint="Minimum 8 characters. Share securely and ask them to change it."><Input type="text" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="First name"><Input value={createForm.firstName} onChange={(e) => setCreateForm({ ...createForm, firstName: e.target.value })} /></Field>
            <Field label="Last name"><Input value={createForm.lastName} onChange={(e) => setCreateForm({ ...createForm, lastName: e.target.value })} /></Field>
          </div>
          <Field label="Role">
            <Select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}>
              {ROLES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(editing)}
        title={`Edit ${editing?.email ?? ''}`}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={busy} onClick={() => void saveEdit()}>Save</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Role">
            <Select value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
              {ROLES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
              {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </Field>
        </div>
      </Modal>
    </>
  );
}

interface AuditRow {
  id: string;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  admin?: { id: string; email: string; role: string } | null;
}

function AuditLogs() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<AuditRow | null>(null);

  const { items, meta, loading, error } = usePaginated<AuditRow>('/audit-logs', {
    ...(action ? { action } : {}),
    ...(entityType ? { entityType } : {}),
    ...(from ? { from: new Date(from).toISOString() } : {}),
    ...(to ? { to: new Date(to).toISOString() } : {}),
  }, page);

  return (
    <>
      <Card>
        <div className="toolbar">
          <Input placeholder="Action contains…" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} />
          <Input placeholder="Entity type" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} />
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['When', 'Admin', 'Action', 'Entity', 'IP', '']} loading={loading} empty="No audit events.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>{formatDate(row.createdAt)}</td>
              <td>{row.admin?.email ?? '—'}</td>
              <td className="mono">{row.action}</td>
              <td>{row.entityType ? `${row.entityType}${row.entityId ? ` · ${row.entityId.slice(0, 8)}` : ''}` : '—'}</td>
              <td>{row.ipAddress ?? '—'}</td>
              <td><Button variant="secondary" onClick={() => setSelected(row)}>Details</Button></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal open={Boolean(selected)} title="Audit event" onClose={() => setSelected(null)} wide>
        {selected ? (
          <div className="stack">
            <div className="detail-grid">
              <div><span>Action</span><strong className="mono">{selected.action}</strong></div>
              <div><span>Admin</span><strong>{selected.admin?.email ?? '—'}</strong></div>
              <div><span>Entity type</span><strong>{selected.entityType ?? '—'}</strong></div>
              <div><span>Entity ID</span><strong className="mono">{selected.entityId ?? '—'}</strong></div>
              <div><span>IP address</span><strong>{selected.ipAddress ?? '—'}</strong></div>
              <div><span>When</span><strong>{formatDate(selected.createdAt)}</strong></div>
            </div>
            <div>
              <span className="muted">User agent</span>
              <p className="mono small">{selected.userAgent ?? '—'}</p>
            </div>
            <div>
              <span className="muted">Metadata</span>
              <pre className="code-block">{JSON.stringify(selected.metadata ?? {}, null, 2)}</pre>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
