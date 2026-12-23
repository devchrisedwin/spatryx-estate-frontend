import { useState } from 'react';
import { Eye, LogOut, Search, ShieldAlert, UserCog } from 'lucide-react';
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
  Textarea,
  formatDate,
  titleCase,
  useToast,
} from '../components/ui';

interface UserRow {
  id: string;
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  role: string;
  status: string;
  isPremium: boolean;
  phoneVerified: boolean;
  createdAt: string;
  agentVerification?: { status: string } | null;
}

export function UsersPage() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<UserRow | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [statusModal, setStatusModal] = useState<UserRow | null>(null);
  const [newStatus, setNewStatus] = useState('SUSPENDED');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const { items, meta, loading, error, refresh } = usePaginated<UserRow>('/users', {
    ...(query ? { q: query } : {}),
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
  }, page);

  async function openDetail(user: UserRow) {
    setSelected(user);
    setDetail(null);
    try {
      const result = await request<Record<string, unknown>>({ method: 'GET', url: `/users/${user.id}` });
      setDetail(result.data);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function updateStatus() {
    if (!statusModal) return;
    setBusy(true);
    try {
      await request({
        method: 'PATCH',
        url: `/users/${statusModal.id}/status`,
        data: { status: newStatus, ...(reason ? { reason } : {}) },
      });
      notify('User status updated');
      setStatusModal(null);
      setReason('');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function runAction(user: UserRow, action: 'force-logout' | 'reset-password') {
    if (!window.confirm(action === 'force-logout' ? 'Revoke all sessions for this user?' : 'Trigger a password reset for this user?')) return;
    try {
      await request({ method: 'POST', url: `/users/${user.id}/${action}` });
      notify(action === 'force-logout' ? 'Sessions revoked' : 'Password reset triggered');
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Users & agents"
        subtitle="Search accounts, review profiles, and enforce marketplace access."
      />
      {detail && selected ? (
        <Card>
          <div className="card-head">
            <div>
              <h2>{selected.firstName || selected.lastName ? `${selected.firstName ?? ''} ${selected.lastName ?? ''}` : selected.email}</h2>
              <p>{selected.email} · {selected.phone ?? 'No phone'}</p>
            </div>
            <Button variant="secondary" onClick={() => { setDetail(null); setSelected(null); }}>Close</Button>
          </div>
          <pre className="json-view">{JSON.stringify(detail, null, 2)}</pre>
        </Card>
      ) : null}

      <Card>
        <div className="toolbar">
          <form
            className="search-box"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setQuery(search);
            }}
          >
            <Search size={16} />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email or phone" />
          </form>
          <Select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
            <option value="">All roles</option>
            <option value="BUYER">Buyers</option>
            <option value="AGENT">Agents</option>
          </Select>
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DELETED">Deleted</option>
          </Select>
          <Button variant="secondary" onClick={() => void refresh()}>Refresh</Button>
        </div>

        {error ? <div className="alert alert-error">{error}</div> : null}

        <Table headers={['User', 'Role', 'Verification', 'Status', 'Joined', 'Actions']} loading={loading} empty="No users match these filters.">
          {items.map((user) => (
            <tr key={user.id}>
              <td>
                <div className="cell-stack">
                  <strong>{user.firstName || user.lastName ? `${user.firstName ?? ''} ${user.lastName ?? ''}` : 'Unnamed user'}</strong>
                  <span>{user.email ?? user.phone ?? user.id.slice(0, 8)}</span>
                </div>
              </td>
              <td>
                <div className="cell-stack">
                  <span>{titleCase(user.role)}</span>
                  {user.isPremium ? <small className="pill">Premium</small> : null}
                </div>
              </td>
              <td>{user.role === 'AGENT' ? <StatusBadge value={user.agentVerification?.status ?? 'UNVERIFIED'} /> : '—'}</td>
              <td><StatusBadge value={user.status} /></td>
              <td>{formatDate(user.createdAt, false)}</td>
              <td>
                <div className="row-actions">
                  <button className="icon-btn" title="View" onClick={() => void openDetail(user)}><Eye size={16} /></button>
                  <button className="icon-btn" title="Change status" onClick={() => setStatusModal(user)}><ShieldAlert size={16} /></button>
                  <button className="icon-btn" title="Force logout" onClick={() => void runAction(user, 'force-logout')}><LogOut size={16} /></button>
                  <button className="icon-btn" title="Reset password" onClick={() => void runAction(user, 'reset-password')}><UserCog size={16} /></button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(statusModal)}
        title="Update account status"
        onClose={() => setStatusModal(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setStatusModal(null)}>Cancel</Button>
            <Button loading={busy} onClick={() => void updateStatus()}>Save</Button>
          </>
        }
      >
        <div className="stack">
          <p className="muted">Updating <strong>{statusModal?.email}</strong>. Suspending immediately revokes refresh sessions.</p>
          <Field label="New status">
            <Select value={newStatus} onChange={(event) => setNewStatus(event.target.value)}>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DELETED">Deleted</option>
            </Select>
          </Field>
          <Field label="Reason" hint="Recorded in the audit log.">
            <Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
