import { useState, type ReactNode } from 'react';
import { CheckCircle2, Eye, Handshake, XCircle } from 'lucide-react';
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
  formatMoney,
  titleCase,
  useToast,
} from '../components/ui';

interface DealRow {
  id: string;
  reference: string;
  status: string;
  agreedPriceKobo: string;
  agencyFeeKobo: string;
  createdAt: string;
  buyer: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null };
  agent: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null };
  listing: { id: string; title: string };
  payment?: { reference: string; amountKobo: string; status: string } | null;
  escrow?: { amountKobo: string; status: string } | null;
  commission?: { id: string; amountKobo: string; status: string; heldUntil?: string | null } | null;
}

const STATUSES = ['SUBMITTED', 'BUYER_CONFIRMED', 'PAID_ESCROW', 'HANDOVER_CONFIRMED', 'COMMISSION_PENDING', 'COMMISSION_RELEASED', 'DECLINED', 'CANCELLED', 'DISPUTED', 'REFUNDED'];

export function DealsPage() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [detail, setDetail] = useState<DealRow | null>(null);
  const [rejecting, setRejecting] = useState<DealRow | null>(null);
  const [adjusting, setAdjusting] = useState<DealRow | null>(null);
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const { items, meta, loading, error, refresh } = usePaginated<DealRow>('/deals', {
    ...(status ? { status } : {}),
  }, page);

  async function openDetail(row: DealRow) {
    try {
      const result = await request<DealRow>({ method: 'GET', url: `/deals/${row.id}` });
      setDetail(result.data);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function act(row: DealRow, action: 'approve' | 'release' | 'clawback') {
    setBusy(true);
    try {
      if (action === 'approve') {
        await request({ method: 'POST', url: `/deals/${row.id}/approve-evidence` });
      } else if (action === 'release' && row.commission) {
        await request({ method: 'POST', url: `/commissions/${row.commission.id}/release` });
      } else if (action === 'clawback' && row.commission) {
        await request({ method: 'POST', url: `/commissions/${row.commission.id}/clawback`, data: { reason: reason || 'Commission clawed back by admin' } });
      }
      notify(action === 'approve' ? 'Evidence approved' : action === 'release' ? 'Commission released' : 'Commission clawed back');
      setDetail(null);
      setReason('');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitReject() {
    if (!rejecting) return;
    setBusy(true);
    try {
      await request({ method: 'POST', url: `/deals/${rejecting.id}/reject`, data: { reason } });
      notify('Deal rejected');
      setRejecting(null);
      setReason('');
      setDetail(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitAdjust() {
    if (!adjusting?.commission) return;
    setBusy(true);
    try {
      await request({
        method: 'PATCH',
        url: `/commissions/${adjusting.commission.id}`,
        data: { amountKobo: String(Math.round(Number(amount) * 100)), reason },
      });
      notify('Commission adjusted');
      setAdjusting(null);
      setReason('');
      setAmount('');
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
        title="Deals & commissions"
        subtitle="Track the deal pipeline, approve evidence, and manage agent commissions."
      />
      <Card>
        <div className="toolbar">
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Reference', 'Listing', 'Buyer', 'Agent', 'Price', 'Agency fee', 'Status', 'Created', 'Actions']} loading={loading} empty="No deals recorded yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td className="mono">{row.reference}</td>
              <td>{row.listing.title}</td>
              <td>{row.buyer.email}</td>
              <td>{row.agent.email}</td>
              <td>{formatMoney(row.agreedPriceKobo)}</td>
              <td>{formatMoney(row.agencyFeeKobo)}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>{formatDate(row.createdAt, false)}</td>
              <td><button className="icon-btn" title="View deal" onClick={() => void openDetail(row)}><Eye size={16} /></button></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(detail)}
        title="Deal details"
        wide
        onClose={() => setDetail(null)}
        footer={
          detail ? (
            <>
              {detail.commission && ['HELD', 'PENDING'].includes(detail.commission.status) ? (
                <>
                  <Button variant="secondary" onClick={() => { setAdjusting(detail); setAmount(String(Number(detail.commission?.amountKobo ?? 0) / 100)); setReason(''); }}>Adjust commission</Button>
                  <Button variant="danger" onClick={() => void act(detail, 'clawback')} loading={busy}>Claw back</Button>
                  <Button onClick={() => void act(detail, 'release')} loading={busy}>Release commission</Button>
                </>
              ) : null}
              {!['DECLINED', 'CANCELLED', 'REFUNDED', 'COMMISSION_RELEASED'].includes(detail.status) ? (
                <>
                  <Button variant="danger" onClick={() => { setRejecting(detail); setReason(''); }}>Reject deal</Button>
                  <Button onClick={() => void act(detail, 'approve')} loading={busy}><CheckCircle2 size={15} /> Approve evidence</Button>
                </>
              ) : null}
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="stack">
            <div className="detail-grid">
              <Detail label="Reference" value={<span className="mono">{detail.reference}</span>} />
              <Detail label="Status" value={<StatusBadge value={detail.status} />} />
              <Detail label="Listing" value={detail.listing.title} />
              <Detail label="Agreed price" value={formatMoney(detail.agreedPriceKobo)} />
              <Detail label="Agency fee" value={formatMoney(detail.agencyFeeKobo)} />
              <Detail label="Buyer" value={detail.buyer.email ?? '—'} />
              <Detail label="Agent" value={detail.agent.email ?? '—'} />
              <Detail label="Created" value={formatDate(detail.createdAt)} />
            </div>
            <div className="detail-grid">
              <Detail label="Escrow" value={detail.escrow ? `${formatMoney(detail.escrow.amountKobo)} · ${titleCase(detail.escrow.status)}` : '—'} />
              <Detail label="Payment" value={detail.payment ? `${detail.payment.reference} · ${titleCase(detail.payment.status)}` : '—'} />
              <Detail label="Commission" value={detail.commission ? `${formatMoney(detail.commission.amountKobo)} · ${titleCase(detail.commission.status)}` : '—'} />
              <Detail label="Commission hold until" value={formatDate(detail.commission?.heldUntil, false)} />
            </div>
            {!detail.commission && detail.escrow ? (
              <div className="alert alert-info">
                <Handshake size={16} /> Escrow held. Approving evidence will move the deal to commission pending and place the agent commission on hold.
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        title="Reject deal"
        onClose={() => setRejecting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => void submitReject()}><XCircle size={15} /> Reject deal</Button>
          </>
        }
      >
        <Field label="Reason"><Textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>

      <Modal
        open={Boolean(adjusting)}
        title="Adjust commission"
        onClose={() => setAdjusting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjusting(null)}>Cancel</Button>
            <Button loading={busy} disabled={!amount || reason.trim().length < 3} onClick={() => void submitAdjust()}>Save</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Agent commission (₦)"><Input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Reason"><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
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
