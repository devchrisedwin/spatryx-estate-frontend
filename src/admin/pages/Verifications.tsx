import { useState, type ReactNode } from 'react';
import { CheckCircle2, Eye, FileText, MessageSquareWarning, XCircle } from 'lucide-react';
import { errorMessage, request } from '../lib/api';
import { usePaginated } from '../lib/usePaginated';
import {
  Button,
  Card,
  Field,
  Modal,
  PageHeader,
  Pagination,
  StatusBadge,
  Table,
  Tabs,
  Textarea,
  formatDate,
  useToast,
} from '../components/ui';

interface VerificationRow {
  id: string;
  status: string;
  submittedAt?: string | null;
  createdAt: string;
  slaHours: number;
  infoRequested?: string | null;
  rejectionReason?: string | null;
  user: { id: string; email?: string | null; phone?: string | null; firstName?: string | null; lastName?: string | null };
  _count: { documents: number };
}

interface VerificationDetail extends VerificationRow {
  documents: {
    id: string;
    type?: string;
    documentType?: string;
    status: string;
    originalName?: string;
    previewUrl?: string;
  }[];
  reviewedBy?: { email: string } | null;
}

type TabValue = 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_MORE_INFO';

export function VerificationsPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState<TabValue>('PENDING');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<VerificationDetail | null>(null);
  const [rejecting, setRejecting] = useState<VerificationRow | null>(null);
  const [requesting, setRequesting] = useState<VerificationRow | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const { items, meta, loading, error, refresh } = usePaginated<VerificationRow>(
    '/agent-verifications',
    { status: tab },
    page,
  );

  async function openDetail(row: VerificationRow) {
    try {
      const result = await request<VerificationDetail>({ method: 'GET', url: `/agent-verifications/${row.id}` });
      setDetail(result.data);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function act(row: VerificationRow, action: 'claim' | 'approve') {
    setBusy(true);
    try {
      await request({ method: 'POST', url: `/agent-verifications/${row.id}/${action}` });
      notify(action === 'claim' ? 'Verification claimed' : 'Agent approved');
      setDetail(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitReason(kind: 'reject' | 'request-info') {
    const row = kind === 'reject' ? rejecting : requesting;
    if (!row) return;
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: `/agent-verifications/${row.id}/${kind}`,
        data: kind === 'reject' ? { reason } : { message: reason },
      });
      notify(kind === 'reject' ? 'Verification rejected' : 'Additional information requested');
      setRejecting(null);
      setRequesting(null);
      setReason('');
      setDetail(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Agent verification"
        subtitle="Review KYC documents, claim applications, and keep the verification SLA on track."
      />
      <Card>
        <Tabs
          value={tab}
          onChange={(value) => { setTab(value); setPage(1); }}
          tabs={[
            { value: 'PENDING', label: 'Pending' },
            { value: 'NEEDS_MORE_INFO', label: 'Info requested' },
            { value: 'APPROVED', label: 'Approved' },
            { value: 'REJECTED', label: 'Rejected' },
          ]}
        />
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Agent', 'Submitted', 'SLA', 'Documents', 'Status', 'Actions']} loading={loading} empty="No applications in this queue.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>
                <div className="cell-stack">
                  <strong>{row.user.firstName || row.user.lastName ? `${row.user.firstName ?? ''} ${row.user.lastName ?? ''}` : 'Agent'}</strong>
                  <span>{row.user.email ?? row.user.phone}</span>
                </div>
              </td>
              <td>{formatDate(row.submittedAt ?? row.createdAt)}</td>
              <td className={row.slaHours > 48 ? 'danger-text' : ''}>{row.slaHours}h</td>
              <td>{row._count.documents} files</td>
              <td><StatusBadge value={row.status} /></td>
              <td>
                <div className="row-actions">
                  <button className="icon-btn" title="Review" onClick={() => void openDetail(row)}><Eye size={16} /></button>
                  {row.status === 'PENDING' || row.status === 'NEEDS_MORE_INFO' ? (
                    <>
                      <button className="icon-btn success" title="Approve" onClick={() => void act(row, 'approve')}><CheckCircle2 size={16} /></button>
                      <button className="icon-btn danger" title="Reject" onClick={() => { setRejecting(row); setReason(''); }}><XCircle size={16} /></button>
                      <button className="icon-btn" title="Request more info" onClick={() => { setRequesting(row); setReason(''); }}><MessageSquareWarning size={16} /></button>
                    </>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(detail)}
        title="Verification application"
        wide
        onClose={() => setDetail(null)}
        footer={
          detail?.status === 'PENDING' || detail?.status === 'NEEDS_MORE_INFO' ? (
            <>
              <Button variant="secondary" onClick={() => void act(detail, 'claim')} loading={busy}>Claim</Button>
              <Button variant="danger" onClick={() => { setRejecting(detail); setDetail(null); }}>Reject</Button>
              <Button onClick={() => void act(detail, 'approve')} loading={busy}>Approve agent</Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="stack">
            <div className="detail-grid">
              <Detail label="Agent" value={`${detail.user.firstName ?? ''} ${detail.user.lastName ?? ''}`.trim() || detail.user.email || '—'} />
              <Detail label="Email" value={detail.user.email ?? '—'} />
              <Detail label="Phone" value={detail.user.phone ?? '—'} />
              <Detail label="Status" value={<StatusBadge value={detail.status} />} />
              <Detail label="SLA" value={`${detail.slaHours} hours`} />
              <Detail label="Reviewer" value={detail.reviewedBy?.email ?? 'Unassigned'} />
            </div>
            {detail.infoRequested ? <div className="alert alert-info">{detail.infoRequested}</div> : null}
            {detail.rejectionReason ? <div className="alert alert-error">{detail.rejectionReason}</div> : null}
            <h3>Submitted documents</h3>
            <div className="document-grid">
              {detail.documents.map((document) => (
                <a key={document.id} href={document.previewUrl} target="_blank" rel="noreferrer" className="document-tile">
                  <FileText size={20} />
                  <div>
                    <strong>{document.documentType ?? document.type ?? 'Document'}</strong>
                    <span>{document.originalName ?? document.status}</span>
                  </div>
                  <StatusBadge value={document.status} />
                </a>
              ))}
              {detail.documents.length === 0 ? <p className="muted">No documents uploaded.</p> : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        title="Reject verification"
        onClose={() => setRejecting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => void submitReason('reject')}>Reject application</Button>
          </>
        }
      >
        <Field label="Reason for rejection" hint="This is sent to the agent by email and in-app notification.">
          <Textarea rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain what was wrong with the submitted documents…" />
        </Field>
      </Modal>

      <Modal
        open={Boolean(requesting)}
        title="Request more information"
        onClose={() => setRequesting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRequesting(null)}>Cancel</Button>
            <Button loading={busy} disabled={reason.trim().length < 3} onClick={() => void submitReason('request-info')}>Send request</Button>
          </>
        }
      >
        <Field label="Message to agent">
          <Textarea rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Tell the agent exactly what document or detail is needed…" />
        </Field>
      </Modal>
    </>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
