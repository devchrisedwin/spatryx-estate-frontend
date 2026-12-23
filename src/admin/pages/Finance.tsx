import { useEffect, useState } from 'react';
import { RefreshCw, RotateCcw, Wallet } from 'lucide-react';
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

type TabValue = 'payments' | 'withdrawals' | 'escrow' | 'ledger' | 'reconciliation';

export function FinancePage() {
  const [tab, setTab] = useState<TabValue>('payments');
  return (
    <>
      <PageHeader title="Finance center" subtitle="Payments, payouts, escrow, ledger and reconciliation." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'payments', label: 'Payments' },
          { value: 'withdrawals', label: 'Withdrawals' },
          { value: 'escrow', label: 'Escrow' },
          { value: 'ledger', label: 'Ledger' },
          { value: 'reconciliation', label: 'Reconciliation' },
        ]}
      />
      {tab === 'payments' ? <Payments /> : null}
      {tab === 'withdrawals' ? <Withdrawals /> : null}
      {tab === 'escrow' ? <Escrow /> : null}
      {tab === 'ledger' ? <Ledger /> : null}
      {tab === 'reconciliation' ? <Reconciliation /> : null}
    </>
  );
}

interface PaymentRow {
  id: string;
  reference: string;
  purpose: string;
  status: string;
  amountKobo: string;
  channel?: string | null;
  createdAt: string;
  paidAt?: string | null;
  user?: { email?: string | null } | null;
}

function Payments() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [purpose, setPurpose] = useState('');
  const [refunding, setRefunding] = useState<PaymentRow | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<PaymentRow>('/payments', {
    ...(status ? { status } : {}),
    ...(purpose ? { purpose } : {}),
  }, page);

  async function reverify(row: PaymentRow) {
    try {
      await request({ method: 'POST', url: `/payments/${row.id}/reverify` });
      notify('Payment re-verified');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function refund() {
    if (!refunding) return;
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: `/payments/${refunding.id}/refund`,
        data: { reason, ...(amount ? { amountKobo: String(Math.round(Number(amount) * 100)) } : {}) },
      });
      notify('Refund processed');
      setRefunding(null);
      setAmount('');
      setReason('');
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
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {['PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'ABANDONED', 'REFUNDED', 'PARTIALLY_REFUNDED'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Select value={purpose} onChange={(e) => { setPurpose(e.target.value); setPage(1); }}>
            <option value="">All purposes</option>
            {['SUBSCRIPTION', 'LISTING_CREDIT', 'LISTING_FEE', 'SERVICE_PAYMENT', 'DEAL_COMMISSION', 'VERIFICATION_FEE', 'REFUND', 'OTHER'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Button variant="secondary" onClick={() => void refresh()}><RefreshCw size={15} /> Refresh</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Reference', 'User', 'Purpose', 'Amount', 'Status', 'Channel', 'Created', 'Actions']} loading={loading} empty="No payments found.">
          {items.map((row) => (
            <tr key={row.id}>
              <td className="mono">{row.reference}</td>
              <td>{row.user?.email ?? '—'}</td>
              <td>{titleCase(row.purpose)}</td>
              <td className="strong">{formatMoney(row.amountKobo)}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>{row.channel ?? '—'}</td>
              <td>{formatDate(row.createdAt, false)}</td>
              <td>
                <div className="row-actions">
                  <button className="icon-btn" title="Re-verify" onClick={() => void reverify(row)}><RefreshCw size={15} /></button>
                  {['SUCCESS', 'PARTIALLY_REFUNDED'].includes(row.status) ? (
                    <Button variant="secondary" onClick={() => { setRefunding(row); setAmount(''); setReason(''); }}>Refund</Button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(refunding)}
        title="Refund payment"
        onClose={() => setRefunding(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefunding(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => void refund()}>Process refund</Button>
          </>
        }
      >
        <div className="stack">
          <p className="muted">Payment <span className="mono">{refunding?.reference}</span> · {formatMoney(refunding?.amountKobo)}</p>
          <Field label="Amount (₦)" hint="Leave empty to refund the full amount."><Input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Reason"><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
      </Modal>
    </>
  );
}

interface WithdrawalRow {
  id: string;
  reference: string;
  amountKobo: string;
  status: string;
  createdAt: string;
  failureReason?: string | null;
  agent: { email?: string | null };
  payoutAccount?: { bankName?: string; accountNumber?: string; accountName?: string } | null;
}

function Withdrawals() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [rejecting, setRejecting] = useState<WithdrawalRow | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<WithdrawalRow>('/withdrawals', {
    ...(status ? { status } : {}),
  }, page);

  async function act(row: WithdrawalRow, action: 'approve' | 'retry') {
    setBusy(true);
    try {
      await request({ method: 'POST', url: `/withdrawals/${row.id}/${action}` });
      notify(action === 'approve' ? 'Withdrawal approved' : 'Withdrawal retry initiated');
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
      await request({ method: 'POST', url: `/withdrawals/${rejecting.id}/reject`, data: { reason } });
      notify('Withdrawal rejected and funds returned');
      setRejecting(null);
      setReason('');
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
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'REJECTED', 'CANCELLED'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Reference', 'Agent', 'Bank', 'Amount', 'Status', 'Created', 'Actions']} loading={loading} empty="No withdrawals found.">
          {items.map((row) => (
            <tr key={row.id}>
              <td className="mono">{row.reference}</td>
              <td>{row.agent.email ?? '—'}</td>
              <td>{row.payoutAccount ? `${row.payoutAccount.bankName ?? ''} ${row.payoutAccount.accountNumber ?? ''}`.trim() : '—'}</td>
              <td className="strong">{formatMoney(row.amountKobo)}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>{formatDate(row.createdAt, false)}</td>
              <td>
                <div className="row-actions">
                  {row.status === 'PENDING' ? <Button loading={busy} onClick={() => void act(row, 'approve')}>Approve</Button> : null}
                  {row.status === 'FAILED' ? <Button loading={busy} onClick={() => void act(row, 'retry')}><RotateCcw size={14} /> Retry</Button> : null}
                  {['PENDING', 'FAILED'].includes(row.status) ? (
                    <Button variant="danger" onClick={() => { setRejecting(row); setReason(''); }}>Reject</Button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(rejecting)}
        title="Reject withdrawal"
        onClose={() => setRejecting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => void submitReject()}>Reject & refund</Button>
          </>
        }
      >
        <Field label="Reason" hint="Funds are returned to the agent's wallet."><Textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
    </>
  );
}

interface EscrowRow {
  id: string;
  reference: string;
  amountKobo: string;
  status: string;
  createdAt: string;
  payer?: { email?: string | null } | null;
  provider?: { businessName: string } | null;
  agent?: { email?: string | null } | null;
  serviceRequest?: { reference: string } | null;
  deal?: { reference: string } | null;
}

function Escrow() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const { items, meta, loading, error } = usePaginated<EscrowRow>('/escrow', {
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
  }, page);

  return (
    <Card>
      <div className="toolbar">
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {['PENDING', 'FUNDED', 'HELD', 'RELEASED', 'REFUNDED', 'DISPUTED', 'CANCELLED'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
        </Select>
        <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
          <option value="">All types</option>
          <option value="service">Service</option>
          <option value="deal">Deal</option>
        </Select>
      </div>
      {error ? <div className="alert alert-error">{error}</div> : null}
      <Table headers={['Reference', 'Payer', 'Beneficiary', 'Linked', 'Amount', 'Status', 'Created']} loading={loading} empty="No escrow records found.">
        {items.map((row) => (
          <tr key={row.id}>
            <td className="mono">{row.reference}</td>
            <td>{row.payer?.email ?? '—'}</td>
            <td>{row.provider?.businessName ?? row.agent?.email ?? '—'}</td>
            <td className="mono">{row.serviceRequest?.reference ?? row.deal?.reference ?? '—'}</td>
            <td className="strong">{formatMoney(row.amountKobo)}</td>
            <td><StatusBadge value={row.status} /></td>
            <td>{formatDate(row.createdAt, false)}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </Card>
  );
}

interface LedgerRow {
  id: string;
  reference: string;
  type: string;
  direction: string;
  amountKobo: string;
  balanceAfterKobo: string;
  description?: string | null;
  createdAt: string;
  wallet?: { agentId: string } | null;
}

function Ledger() {
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [direction, setDirection] = useState('');
  const { items, meta, loading, error } = usePaginated<LedgerRow>('/ledger', {
    ...(type ? { type } : {}),
    ...(direction ? { direction } : {}),
  }, page);

  return (
    <Card>
      <div className="toolbar">
        <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
          <option value="">All types</option>
          {['CREDIT', 'DEBIT', 'HOLD', 'RELEASE', 'REFUND', 'COMMISSION', 'WITHDRAWAL', 'ADJUSTMENT'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
        </Select>
        <Select value={direction} onChange={(e) => { setDirection(e.target.value); setPage(1); }}>
          <option value="">Both directions</option>
          <option value="CREDIT">Credit</option>
          <option value="DEBIT">Debit</option>
        </Select>
      </div>
      {error ? <div className="alert alert-error">{error}</div> : null}
      <Table headers={['Reference', 'Type', 'Direction', 'Amount', 'Balance after', 'Wallet', 'Description', 'Date']} loading={loading} empty="Ledger is empty.">
        {items.map((row) => (
          <tr key={row.id}>
            <td className="mono">{row.reference}</td>
            <td>{titleCase(row.type)}</td>
            <td><StatusBadge value={row.direction === 'CREDIT' ? 'ACTIVE' : 'DEBIT'} /></td>
            <td className="strong">{formatMoney(row.amountKobo)}</td>
            <td>{formatMoney(row.balanceAfterKobo)}</td>
            <td className="mono">{row.wallet?.agentId?.slice(0, 8)}</td>
            <td>{row.description ?? '—'}</td>
            <td>{formatDate(row.createdAt, false)}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </Card>
  );
}

interface ReconData {
  paystackConfigured: boolean;
  note: string;
  payments: { purpose: string; status: string; count: number; amountKobo: string }[];
  withdrawals: { status: string; count: number; amountKobo: string }[];
  escrows: { status: string; count: number; amountKobo: string }[];
  commissions: { status: string; count: number; amountKobo: string }[];
}

function Reconciliation() {
  const { notify } = useToast();
  const [data, setData] = useState<ReconData | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  async function load() {
    setLoading(true);
    try {
      const result = await request<ReconData>({
        method: 'GET',
        url: '/settlements/reconciliation',
        params: { ...(from ? { from } : {}), ...(to ? { to } : {}) },
      });
      setData(result.data);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card>
      <div className="toolbar">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <Button variant="secondary" loading={loading} onClick={() => void load()}><Wallet size={15} /> Run reconciliation</Button>
      </div>
      {data ? (
        <div className="stack">
          <div className={`alert ${data.paystackConfigured ? 'alert-info' : 'alert-error'}`}>{data.note}</div>
          {([
            ['Payments', data.payments.map((r) => ({ label: `${titleCase(r.purpose)} · ${titleCase(r.status)}`, ...r }))],
            ['Withdrawals', data.withdrawals.map((r) => ({ label: titleCase(r.status), ...r }))],
            ['Escrow', data.escrows.map((r) => ({ label: titleCase(r.status), ...r }))],
            ['Commissions', data.commissions.map((r) => ({ label: titleCase(r.status), ...r }))],
          ] as const).map(([title, rows]) => (
            <div key={title}>
              <h3>{title}</h3>
              <Table headers={['Group', 'Count', 'Amount']} empty="No data.">
                {rows.map((row, index) => (
                  <tr key={`${title}-${index}`}>
                    <td>{row.label}</td>
                    <td>{row.count}</td>
                    <td className="strong">{formatMoney(row.amountKobo)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
