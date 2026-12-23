import { useEffect, useRef, useState } from 'react';
import { Plus, Send, UserCheck } from 'lucide-react';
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
  Tabs,
  Textarea,
  formatDate,
  titleCase,
  useToast,
} from '../components/ui';

interface ConversationRow {
  id: string;
  status: string;
  subject?: string | null;
  lastMessageAt?: string | null;
  createdAt: string;
  buyer?: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null } | null;
  agent?: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null } | null;
  assignedAdmin?: { id: string; email: string } | null;
  listing?: { id: string; title: string } | null;
  _count: { messages: number };
}

interface Message {
  id: string;
  body: string;
  type: string;
  createdAt: string;
  senderUser?: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null } | null;
  senderAdmin?: { id: string; email: string } | null;
}

interface ConversationDetail extends ConversationRow {
  messages: Message[];
  reports?: { reason?: string; createdAt: string }[];
}

interface CannedResponse {
  id: string;
  title: string;
  body: string;
  category?: string | null;
  isActive: boolean;
}

export function SupportPage() {
  const [tab, setTab] = useState<'inbox' | 'canned'>('inbox');
  return (
    <>
      <PageHeader title="Support desk" subtitle="Respond to buyer and agent conversations in real time." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'inbox', label: 'Inbox' },
          { value: 'canned', label: 'Canned responses' },
        ]}
      />
      {tab === 'inbox' ? <Inbox /> : <CannedResponses />}
    </>
  );
}

function Inbox() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [assignee, setAssignee] = useState('');
  const [selected, setSelected] = useState<ConversationDetail | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [canned, setCanned] = useState<CannedResponse[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const { items, meta, loading, error, refresh } = usePaginated<ConversationRow>('/support/conversations', {
    ...(status ? { status } : {}),
    ...(assignee ? { assignee } : {}),
  }, page);

  useEffect(() => {
    request<CannedResponse[]>({ method: 'GET', url: '/support/canned-responses', params: { limit: 100 } })
      .then((result) => setCanned(result.data.filter((r) => r.isActive)))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selected?.messages.length]);

  async function openConversation(row: ConversationRow) {
    try {
      const result = await request<ConversationDetail>({ method: 'GET', url: `/support/conversations/${row.id}` });
      setSelected(result.data);
      if (result.data.status === 'OPEN' && row.status !== 'OPEN') refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: `/support/conversations/${selected.id}/messages`,
        data: { body: reply.trim() },
      });
      setReply('');
      const result = await request<ConversationDetail>({ method: 'GET', url: `/support/conversations/${selected.id}` });
      setSelected(result.data);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function assignToMe() {
    if (!selected) return;
    try {
      await request({ method: 'POST', url: `/support/conversations/${selected.id}/assign`, data: {} });
      notify('Conversation assigned to you');
      const result = await request<ConversationDetail>({ method: 'GET', url: `/support/conversations/${selected.id}` });
      setSelected(result.data);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function setStatusValue(value: string) {
    if (!selected) return;
    try {
      await request({ method: 'PATCH', url: `/support/conversations/${selected.id}/status`, data: { status: value } });
      notify(`Conversation marked ${value}`);
      const result = await request<ConversationDetail>({ method: 'GET', url: `/support/conversations/${selected.id}` });
      setSelected(result.data);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <div className="inbox">
      <Card className="inbox-list">
        <div className="toolbar compact">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All</option>
            {['open', 'pending', 'resolved', 'closed', 'archived'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Select value={assignee} onChange={(e) => { setAssignee(e.target.value); setPage(1); }}>
            <option value="">Everyone</option>
            <option value="me">Assigned to me</option>
            <option value="unassigned">Unassigned</option>
          </Select>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        {loading ? <div className="list-loading">Loading conversations…</div> : null}
        <div className="conversation-list">
          {items.map((row) => (
            <button
              key={row.id}
              className={`conversation-item ${selected?.id === row.id ? 'active' : ''}`}
              onClick={() => void openConversation(row)}
            >
              <div className="conversation-top">
                <strong>{row.subject ?? `${row.buyer?.firstName ?? 'Buyer'} conversation`}</strong>
                <StatusBadge value={row.status} />
              </div>
              <span>{row.listing?.title ?? 'General support'}</span>
              <small>
                {row.buyer?.email ?? row.agent?.email ?? '—'} · {row._count.messages} msgs · {formatDate(row.lastMessageAt ?? row.createdAt, false)}
              </small>
            </button>
          ))}
          {!loading && items.length === 0 ? <p className="muted center">No conversations.</p> : null}
        </div>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Card className="inbox-thread">
        {selected ? (
          <>
            <div className="thread-head">
              <div>
                <h2>{selected.subject ?? `Conversation with ${selected.buyer?.email ?? selected.agent?.email ?? 'user'}`}</h2>
                <p>
                  {selected.listing?.title ?? 'General support'} · Assigned to {selected.assignedAdmin?.email ?? 'nobody'}
                </p>
              </div>
              <div className="row-actions">
                <Button variant="secondary" onClick={() => void assignToMe()}><UserCheck size={15} /> Assign to me</Button>
                <Select value={selected.status.toLowerCase()} onChange={(e) => void setStatusValue(e.target.value)}>
                  {['open', 'pending', 'resolved', 'closed', 'archived'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
                </Select>
              </div>
            </div>
            <div className="thread-body">
              {selected.messages.map((message) => {
                const outgoing = Boolean(message.senderAdmin);
                return (
                  <div key={message.id} className={`bubble-row ${outgoing ? 'outgoing' : 'incoming'}`}>
                    <div className="bubble">
                      <span className="bubble-author">
                        {outgoing ? `Support · ${message.senderAdmin?.email}` : (message.senderUser?.email ?? 'User')}
                      </span>
                      <p>{message.body}</p>
                      <small>{formatDate(message.createdAt)}</small>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <div className="thread-compose">
              {canned.length > 0 ? (
                <Select
                  value=""
                  onChange={(e) => {
                    const found = canned.find((item) => item.id === e.target.value);
                    if (found) setReply((current) => (current ? `${current}\n${found.body}` : found.body));
                  }}
                >
                  <option value="">Insert canned response…</option>
                  {canned.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                </Select>
              ) : null}
              <Textarea
                rows={3}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write a reply…"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    void sendReply();
                  }
                }}
              />
              <Button onClick={() => void sendReply()} loading={busy} disabled={!reply.trim()}><Send size={15} /> Send reply</Button>
            </div>
          </>
        ) : (
          <div className="empty-state">
            <h3>Select a conversation</h3>
            <p>Choose a conversation on the left to read and reply.</p>
          </div>
        )}
      </Card>
    </div>
  );
}

function CannedResponses() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', category: '' });
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<CannedResponse>('/support/canned-responses', {}, page);

  async function create() {
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: '/support/canned-responses',
        data: { title: form.title, body: form.body, ...(form.category ? { category: form.category } : {}) },
      });
      notify('Canned response created');
      setCreating(false);
      setForm({ title: '', body: '', category: '' });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item: CannedResponse) {
    try {
      await request({ method: 'PATCH', url: `/support/canned-responses/${item.id}`, data: { isActive: !item.isActive } });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <Button onClick={() => setCreating(true)}><Plus size={16} /> New canned response</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <div className="canned-grid">
          {items.map((item) => (
            <div className="canned-card" key={item.id}>
              <div className="canned-head">
                <strong>{item.title}</strong>
                <StatusBadge value={item.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </div>
              {item.category ? <span className="pill">{item.category}</span> : null}
              <p>{item.body}</p>
              <Button variant="secondary" onClick={() => void toggle(item)}>{item.isActive ? 'Disable' : 'Enable'}</Button>
            </div>
          ))}
          {!loading && items.length === 0 ? <p className="muted">No canned responses yet.</p> : null}
        </div>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={creating}
        title="New canned response"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button loading={busy} disabled={form.title.trim().length < 2 || form.body.trim().length < 2} onClick={() => void create()}>Create</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Category"><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
          <Field label="Body"><Textarea rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}
