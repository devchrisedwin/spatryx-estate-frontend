import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  CircleDollarSign,
  Clock3,
  Handshake,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { errorMessage, request } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  Card,
  PageHeader,
  StatusBadge,
  formatDate,
  formatMoney,
  formatNumber,
  useToast,
} from '../components/ui';

interface DashboardData {
  users: number;
  agents: number;
  listings: number;
  pendingReview: number;
  servicesOpen: number;
  dealsOpen: number;
  disputesOpen: number;
  activeSubscriptions: number;
  signupsLast30: number;
  pendingWithdrawals: number;
  revenueKobo: string;
  escrowHeldKobo: string;
}

interface RevenueReport {
  totalKobo: string;
  series: { period: string; amountKobo: string }[];
}

interface ListingRow {
  id: string;
  title: string;
  priceKobo: string;
  status: string;
  createdAt: string;
  agent?: { firstName?: string | null; lastName?: string | null; email?: string | null } | null;
}

interface PaymentRow {
  id: string;
  reference: string;
  amountKobo: string;
  status: string;
  purpose: string;
  createdAt: string;
  user?: { email?: string | null } | null;
}

export function DashboardPage() {
  const { notify } = useToast();
  const { hasRole } = useAuth();
  const canSeeFinance = hasRole('SUPER_ADMIN', 'FINANCE');
  const [data, setData] = useState<DashboardData | null>(null);
  const [revenue, setRevenue] = useState<RevenueReport | null>(null);
  const [pending, setPending] = useState<ListingRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [dashboard, revenueResult, pendingResult] = await Promise.all([
          request<DashboardData>({ method: 'GET', url: '/dashboard' }),
          request<RevenueReport>({ method: 'GET', url: '/reports/revenue', params: { groupBy: 'day' } }),
          request<ListingRow[]>({ method: 'GET', url: '/listings/pending-review', params: { limit: 5 } }),
        ]);
        if (!active) return;
        setData(dashboard.data);
        setRevenue(revenueResult.data);
        setPending(pendingResult.data);
        if (canSeeFinance) {
          const paymentResult = await request<PaymentRow[]>({ method: 'GET', url: '/payments', params: { limit: 6 } });
          if (active) setPayments(paymentResult.data);
        }
      } catch (err) {
        notify(errorMessage(err), 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [notify, canSeeFinance]);

  const maxRevenue = Math.max(...(revenue?.series.map((point) => Number(point.amountKobo)) ?? [0]), 1);

  return (
    <>
      <PageHeader
        title="Operations overview"
        subtitle="Live marketplace health, revenue and moderation queues."
      />

      {loading || !data ? (
        <div className="stat-grid">
          {Array.from({ length: 8 }).map((_, index) => (
            <div className="stat-card stat-skeleton" key={index} />
          ))}
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <StatCard icon={Users} label="Total users" value={formatNumber(data.users)} note={`${data.signupsLast30} joined in 30 days`} tone="blue" />
            <StatCard icon={ShieldCheck} label="Verified agents" value={formatNumber(data.agents)} note="Active agent accounts" tone="green" />
            <StatCard icon={Building2} label="Live listings" value={formatNumber(data.listings)} note={`${data.pendingReview} awaiting review`} tone="amber" />
            <StatCard icon={CircleDollarSign} label="Platform revenue" value={formatMoney(data.revenueKobo)} note="All successful payments" tone="green" />
            <StatCard icon={Wallet} label="Escrow held" value={formatMoney(data.escrowHeldKobo)} note="Funds under protection" tone="purple" />
            <StatCard icon={Clock3} label="Pending withdrawals" value={formatNumber(data.pendingWithdrawals)} note="Awaiting finance action" tone="amber" />
            <StatCard icon={Handshake} label="Open deals" value={formatNumber(data.dealsOpen)} note={`${data.disputesOpen} open disputes`} tone="blue" />
            <StatCard icon={TrendingUp} label="Subscriptions" value={formatNumber(data.activeSubscriptions)} note="Active plans" tone="purple" />
          </div>

          <div className="dashboard-grid">
            <Card className="chart-card">
              <div className="card-head">
                <div>
                  <h2>Revenue trend</h2>
                  <p>Successful payments, last 30 days</p>
                </div>
                <div className="metric-lg">{formatMoney(revenue?.totalKobo)}</div>
              </div>
              <div className="bar-chart">
                {(revenue?.series ?? []).slice(-14).map((point) => (
                  <div className="bar-col" key={point.period}>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{ height: `${Math.max(4, (Number(point.amountKobo) / maxRevenue) * 100)}%` }}
                        title={formatMoney(point.amountKobo)}
                      />
                    </div>
                    <span>{point.period.slice(5)}</span>
                  </div>
                ))}
                {revenue?.series.length === 0 ? <div className="chart-empty">No revenue recorded yet.</div> : null}
              </div>
            </Card>

            <Card>
              <div className="card-head">
                <div>
                  <h2>Moderation queue</h2>
                  <p>Listings waiting for review</p>
                </div>
                <Link to="/admin/listings" className="text-link">
                  View all <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="mini-list">
                {pending.map((listing) => (
                  <Link to="/admin/listings" key={listing.id} className="mini-row">
                    <div className="mini-icon">
                      <Building2 size={16} />
                    </div>
                    <div>
                      <strong>{listing.title}</strong>
                      <span>{formatMoney(listing.priceKobo)} · {formatDate(listing.createdAt, false)}</span>
                    </div>
                    <StatusBadge value={listing.status} />
                  </Link>
                ))}
                {pending.length === 0 ? <p className="muted">No listings waiting for review.</p> : null}
              </div>
            </Card>
          </div>

          {canSeeFinance ? (
          <Card>
            <div className="card-head">
              <div>
                <h2>Latest payments</h2>
                <p>Most recent successful and pending transactions</p>
              </div>
              <Link to="/admin/finance" className="text-link">
                Finance center <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Customer</th>
                    <th>Purpose</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="mono">{payment.reference}</td>
                      <td>{payment.user?.email ?? '—'}</td>
                      <td>{payment.purpose.replace(/_/g, ' ')}</td>
                      <td className="strong">{formatMoney(payment.amountKobo)}</td>
                      <td><StatusBadge value={payment.status} /></td>
                      <td>{formatDate(payment.createdAt)}</td>
                    </tr>
                  ))}
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="table-empty">No payments yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
          ) : null}
        </>
      )}
    </>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  note,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  note: string;
  tone: 'blue' | 'green' | 'amber' | 'purple';
}) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <div className="stat-icon">
        <Icon size={20} />
      </div>
      <div className="stat-body">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </div>
  );
}
