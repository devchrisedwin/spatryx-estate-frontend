import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  Cpu,
  CreditCard,
  Database,
  HardDrive,
  Mail,
  Pause,
  Play,
  RefreshCw,
  Server,
  ShieldAlert,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { errorMessage, request } from '../lib/api';
import { Card, PageHeader, Table, formatDate, formatNumber, useToast } from '../components/ui';
import { MonitoringIncidents } from './MonitoringIncidents';

type MonitorStatus = 'up' | 'down' | 'degraded';

interface Integration {
  key: string;
  label: string;
  status: 'configured' | 'missing';
  detail: string;
}

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  adminEmail: string | null;
  adminRole: string | null;
  ipAddress: string | null;
  createdAt: string;
}

interface MonitoringData {
  status: MonitorStatus;
  appName: string;
  environment: string;
  generatedAt: string;
  uptimeSeconds: number;
  database: { status: MonitorStatus; latencyMs: number; error?: string };
  runtime: {
    pid: number;
    nodeVersion: string;
    platform: string;
    architecture: string;
    hostname: string;
    cpuModel: string;
    cpuCores: number;
    loadAverage: number[];
    memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number; externalMb: number };
    cpuTime: { userMs: number; systemMs: number };
    systemMemory: { totalMb: number; freeMb: number; usedPercent: number };
  };
  integrations: Integration[];
  counts: {
    users: number | null;
    agents: number | null;
    listedProperties: number | null;
    pendingListings: number | null;
    pendingWithdrawals: number | null;
    openDisputes: number | null;
    openServiceRequests: number | null;
    scheduledBroadcasts: number | null;
    activeAdminSessions: number | null;
  } | null;
  recentAuditLogs: AuditEntry[];
}

const REFRESH_MS = 15000;

const STATUS_COPY: Record<MonitorStatus, { label: string; note: string }> = {
  up: { label: 'All systems operational', note: 'The API, database and core integrations are responding normally.' },
  degraded: { label: 'Degraded performance', note: 'The platform is reachable, but one or more integrations need attention.' },
  down: { label: 'Service disruption', note: 'A critical dependency is unreachable. Investigate immediately.' },
};

export function MonitoringPage() {
  const { notify } = useToast();
  const [data, setData] = useState<MonitoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const mounted = useRef(true);

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await request<MonitoringData>({ method: 'GET', url: '/monitoring/overview' });
      if (!mounted.current) return;
      setData(result.data);
      setLastUpdated(new Date());
    } catch (err) {
      if (mounted.current) notify(errorMessage(err), 'error');
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [notify]);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => void load(true), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [autoRefresh, load]);

  const status = data?.status ?? 'down';
  const statusCopy = STATUS_COPY[status];
  const memory = data?.runtime.memory;
  const heapPercent = memory && memory.heapTotalMb > 0 ? Math.round((memory.heapUsedMb / memory.heapTotalMb) * 100) : 0;
  const counts = data?.counts;

  return (
    <>
      <PageHeader
        title="System monitoring"
        subtitle="Live health, runtime metrics, integrations and operational queues."
        actions={
          <div className="monitor-actions">
            <button
              type="button"
              className={`btn btn-secondary ${autoRefresh ? 'is-on' : ''}`}
              onClick={() => setAutoRefresh((value) => !value)}
              title={autoRefresh ? 'Pause auto refresh' : 'Resume auto refresh'}
            >
              {autoRefresh ? <Pause size={14} /> : <Play size={14} />}
              {autoRefresh ? 'Auto-refresh on' : 'Auto-refresh off'}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void load(true)} disabled={refreshing}>
              <RefreshCw size={15} className={refreshing ? 'spin-icon' : ''} />
              {refreshing ? 'Refreshing' : 'Refresh'}
            </button>
          </div>
        }
      />

      {loading && !data ? (
        <div className="stat-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="stat-card stat-skeleton" key={index} />
          ))}
        </div>
      ) : null}

      {data ? (
        <>
          <div className={`monitor-hero monitor-${status}`}>
            <div className="monitor-hero-icon">
              {status === 'up' ? <CheckCircle2 size={26} /> : status === 'degraded' ? <AlertTriangle size={26} /> : <XCircle size={26} />}
            </div>
            <div className="monitor-hero-copy">
              <span className="monitor-hero-eyebrow">{data.appName} · {data.environment}</span>
              <strong>{statusCopy.label}</strong>
              <p>{statusCopy.note}</p>
            </div>
            <div className="monitor-hero-meta">
              <span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Awaiting refresh'}</span>
              <strong>{formatUptime(data.uptimeSeconds)}</strong>
              <small>API uptime</small>
            </div>
          </div>

          <div className="stat-grid">
            <MetricCard icon={Database} tone="green" label="Database latency" value={`${data.database.latencyMs} ms`} note={data.database.status === 'up' ? 'Ping successful' : 'Database unreachable'} />
            <MetricCard icon={Activity} tone="blue" label="API uptime" value={formatUptime(data.uptimeSeconds)} note={`PID ${data.runtime.pid}`} />
            <MetricCard icon={Cpu} tone="purple" label="Heap memory" value={`${memory?.heapUsedMb ?? 0} MB`} note={`${heapPercent}% of ${memory?.heapTotalMb ?? 0} MB heap`} />
            <MetricCard icon={HardDrive} tone="amber" label="System memory" value={`${data.runtime.systemMemory.usedPercent}%`} note={`${data.runtime.systemMemory.freeMb} MB free of ${data.runtime.systemMemory.totalMb} MB`} />
            <MetricCard icon={Users} tone="green" label="Active admin sessions" value={counts ? formatNumber(counts.activeAdminSessions) : '—'} note="Live refresh tokens" />
            <MetricCard icon={Clock3} tone="blue" label="Refresh cadence" value={`${REFRESH_MS / 1000}s`} note={autoRefresh ? 'Auto-refresh running' : 'Auto-refresh paused'} />
          </div>

          <MonitoringIncidents />

          <div className="dashboard-grid">
            <Card>
              <div className="card-head">
                <div>
                  <h2>Runtime</h2>
                  <p>Process, host and memory details</p>
                </div>
                <Server size={18} className="muted" />
              </div>
              <div className="detail-list">
                <DetailRow label="Node.js" value={data.runtime.nodeVersion} />
                <DetailRow label="Platform" value={`${data.runtime.platform} · ${data.runtime.architecture}`} />
                <DetailRow label="Hostname" value={data.runtime.hostname} />
                <DetailRow label="CPU" value={`${data.runtime.cpuCores} cores · ${data.runtime.cpuModel}`} />
                <DetailRow label="Load average" value={data.runtime.loadAverage.join(' · ')} />
                <DetailRow label="RSS" value={`${memory?.rssMb ?? 0} MB`} />
                <DetailRow label="External" value={`${memory?.externalMb ?? 0} MB`} />
                <DetailRow label="CPU time" value={`${data.runtime.cpuTime.userMs} ms user · ${data.runtime.cpuTime.systemMs} ms system`} />
              </div>
            </Card>

            <Card>
              <div className="card-head">
                <div>
                  <h2>Integrations</h2>
                  <p>Provider configuration status</p>
                </div>
                <ShieldAlert size={18} className="muted" />
              </div>
              <div className="integration-list">
                {data.integrations.map((item) => (
                  <div className="integration-row" key={item.key}>
                    <div className={`integration-dot ${item.status === 'configured' ? 'ok' : 'warn'}`} />
                    <div>
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </div>
                    <IntegrationIcon name={item.key} />
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card>
            <div className="card-head">
              <div>
                <h2>Operational queues</h2>
                <p>Work waiting for admin or automated action</p>
              </div>
            </div>
            <div className="queue-grid">
              <QueueCell icon={Building2} label="Listings pending review" value={counts?.pendingListings} tone="amber" />
              <QueueCell icon={Wallet} label="Pending withdrawals" value={counts?.pendingWithdrawals} tone="amber" />
              <QueueCell icon={ShieldAlert} label="Open disputes" value={counts?.openDisputes} tone="danger" />
              <QueueCell icon={Clock3} label="Open service requests" value={counts?.openServiceRequests} tone="blue" />
              <QueueCell icon={Mail} label="Scheduled broadcasts" value={counts?.scheduledBroadcasts} tone="purple" />
              <QueueCell icon={CheckCircle2} label="Published listings" value={counts?.listedProperties} tone="green" />
              <QueueCell icon={Users} label="Registered users" value={counts?.users} tone="blue" />
              <QueueCell icon={CreditCard} label="Verified agents" value={counts?.agents} tone="green" />
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <div>
                <h2>Recent admin activity</h2>
                <p>Latest entries from the audit trail</p>
              </div>
            </div>
            <Table headers={['Action', 'Entity', 'Admin', 'IP address', 'When']} empty="No audit activity recorded yet.">
              {data.recentAuditLogs.map((entry) => (
                <tr key={entry.id}>
                  <td className="mono">{entry.action}</td>
                  <td>{entry.entityType}{entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ''}</td>
                  <td>{entry.adminEmail ?? 'System'}</td>
                  <td className="mono">{entry.ipAddress ?? '—'}</td>
                  <td>{formatDate(entry.createdAt)}</td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      ) : null}
    </>
  );
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${seconds % 60}s`;
}

function MetricCard({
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
        <strong className="metric-value">{value}</strong>
        <small>{note}</small>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function QueueCell({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: number | null | undefined;
  tone: 'blue' | 'green' | 'amber' | 'purple' | 'danger';
}) {
  return (
    <div className={`queue-cell queue-${tone}`}>
      <div className="queue-icon"><Icon size={17} /></div>
      <div>
        <span>{label}</span>
        <strong>{value === null || value === undefined ? '—' : formatNumber(value)}</strong>
      </div>
    </div>
  );
}

function IntegrationIcon({ name }: { name: string }) {
  const Icon = name === 'email' ? Mail : name === 'payments' ? CreditCard : name === 'sms' ? Mail : HardDrive;
  return <Icon size={17} className="integration-icon" />;
}
