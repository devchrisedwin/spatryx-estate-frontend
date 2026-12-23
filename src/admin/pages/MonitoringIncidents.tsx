import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { errorMessage, request } from '../lib/api';
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  Pagination,
  Select,
  Table,
  Textarea,
  formatDate,
  formatNumber,
  useToast,
} from '../components/ui';

type IncidentStatus = 'UNRESOLVED' | 'RESOLVED';
type IncidentResolutionType = 'SELF_RESOLVED' | 'TECHNICALLY_RESOLVED';
type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
type IncidentCategory =
  | 'INTERNAL'
  | 'VALIDATION'
  | 'AUTH'
  | 'PERMISSION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMIT'
  | 'EXTERNAL'
  | 'DATABASE';

interface IncidentListItem {
  id: string;
  title: string;
  message: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  code: string | null;
  method: string | null;
  path: string | null;
  statusCode: number | null;
  environment: string;
  occurrenceCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  lastRequestId: string | null;
  resolvedAt: string | null;
  resolutionType: IncidentResolutionType | null;
  resolvedBy: { id: string; email: string } | null;
}

interface IncidentEvent {
  id: string;
  kind: string;
  requestId: string | null;
  actorType: string | null;
  actorId: string | null;
  statusCode: number | null;
  message: string;
  metadata: unknown;
  stackTrace: string | null;
  occurredAt: string;
}

interface IncidentDetail extends IncidentListItem {
  metadata: unknown;
  stackTrace: string | null;
  resolutionNote: string | null;
  resolvedBy: { id: string; email: string; role: string } | null;
  affectedUser: { id: string; email: string | null; role: string } | null;
  events: IncidentEvent[];
}

interface IncidentListData {
  items: IncidentListItem[];
  meta: { page: number; limit: number; total: number; totalPages: number };
  summary: { unresolved: number; critical: number; last24h: number };
}

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'UNRESOLVED', label: 'Unresolved' },
  { value: 'RESOLVED', label: 'Resolved' },
];

const RESOLUTION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All resolution types' },
  { value: 'SELF_RESOLVED', label: 'Self resolved' },
  { value: 'TECHNICALLY_RESOLVED', label: 'Technically resolved' },
];

const SEVERITY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All severities' },
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

const CATEGORY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All categories' },
  { value: 'INTERNAL', label: 'Internal' },
  { value: 'DATABASE', label: 'Database' },
  { value: 'EXTERNAL', label: 'External service' },
  { value: 'RATE_LIMIT', label: 'Rate limit' },
  { value: 'AUTH', label: 'Authentication' },
  { value: 'PERMISSION', label: 'Permission' },
  { value: 'VALIDATION', label: 'Validation' },
  { value: 'NOT_FOUND', label: 'Not found' },
  { value: 'CONFLICT', label: 'Conflict' },
];

const SEVERITY_BADGE: Record<IncidentSeverity, string> = {
  CRITICAL: 'badge-danger',
  HIGH: 'badge-warning',
  MEDIUM: 'badge-neutral',
  LOW: 'badge-success',
};

const STATUS_BADGE: Record<IncidentStatus, string> = {
  UNRESOLVED: 'badge-warning',
  RESOLVED: 'badge-success',
};

const RESOLUTION_BADGE: Record<IncidentResolutionType, string> = {
  SELF_RESOLVED: 'badge-neutral',
  TECHNICALLY_RESOLVED: 'badge-success',
};

const RESOLUTION_LABEL: Record<IncidentResolutionType, string> = {
  SELF_RESOLVED: 'Self resolved',
  TECHNICALLY_RESOLVED: 'Technically resolved',
};

export function MonitoringIncidents() {
  const { notify } = useToast();
  const [data, setData] = useState<IncidentListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState('UNRESOLVED');
  const [resolutionType, setResolutionType] = useState('');
  const [severity, setSeverity] = useState('');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<IncidentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [note, setNote] = useState('');
  const [resolving, setResolving] = useState(false);

  const load = useCallback(
    async (background = false) => {
      if (background) setRefreshing(true);
      else setLoading(true);
      try {
        const result = await request<IncidentListData>({
          method: 'GET',
          url: '/monitoring/incidents',
          params: {
            ...(status ? { status } : {}),
            ...(resolutionType ? { resolutionType } : {}),
            ...(severity ? { severity } : {}),
            ...(category ? { category } : {}),
            ...(query ? { q: query } : {}),
            page,
            limit: 20,
          },
        });
        setData(result.data);
      } catch (error) {
        notify(errorMessage(error), 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [category, notify, page, query, resolutionType, severity, status],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const loadDetail = useCallback(
    async (id: string) => {
      setDetailLoading(true);
      try {
        const result = await request<IncidentDetail>({
          method: 'GET',
          url: `/monitoring/incidents/${id}`,
        });
        setDetail(result.data);
        setNote('');
      } catch (error) {
        notify(errorMessage(error), 'error');
        setSelectedId(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    void loadDetail(selectedId);
  }, [loadDetail, selectedId]);

  async function resolveIncident() {
    if (!detail) return;
    if (note.trim().length < 3) {
      notify('Add a short resolution note', 'error');
      return;
    }
    setResolving(true);
    try {
      await request({
        method: 'PATCH',
        url: `/monitoring/incidents/${detail.id}/resolve`,
        data: { note: note.trim() },
      });
      notify('Incident resolved');
      await Promise.all([load(true), loadDetail(detail.id)]);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setResolving(false);
    }
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  }

  return (
    <>
      <Card>
        <div className="card-head">
          <div>
            <h2>Incidents</h2>
            <p>Grouped operational failures with occurrence history and resolution notes.</p>
          </div>
          <Button variant="secondary" loading={refreshing} onClick={() => void load(true)}>
            <RefreshCw size={15} /> Refresh
          </Button>
        </div>

        <div className="incident-summary">
          <div className="incident-summary-item">
            <span><ShieldAlert size={15} /> Unresolved incidents</span>
            <strong>{formatNumber(data?.summary.unresolved ?? 0)}</strong>
          </div>
          <div className="incident-summary-item danger">
            <span><AlertTriangle size={15} /> Critical unresolved</span>
            <strong>{formatNumber(data?.summary.critical ?? 0)}</strong>
          </div>
          <div className="incident-summary-item">
            <span><Clock3 size={15} /> Seen in last 24h</span>
            <strong>{formatNumber(data?.summary.last24h ?? 0)}</strong>
          </div>
        </div>

        <form className="incident-filters" onSubmit={submitSearch}>
          <Field label="Status">
            <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
              {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="Resolution type">
            <Select value={resolutionType} onChange={(event) => { setResolutionType(event.target.value); setPage(1); }}>
              {RESOLUTION_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="Severity">
            <Select value={severity} onChange={(event) => { setSeverity(event.target.value); setPage(1); }}>
              {SEVERITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="Category">
            <Select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
              {CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="Search" className="incident-search">
            <div className="incident-search-row">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Title, message, path or code"
              />
              <Button type="submit" variant="secondary"><Search size={15} /> Search</Button>
            </div>
          </Field>
        </form>

        <Table
          headers={['Incident', 'Severity', 'Category', 'Occurrences', 'Last seen', 'Status', 'Resolution', '']}
          loading={loading}
          empty="No incidents match these filters."
        >
          {(data?.items ?? []).map((incident) => (
            <tr key={incident.id}>
              <td>
                <div className="incident-title-cell">
                  <strong>{incident.title}</strong>
                  <span className="mono">{incident.method} {incident.path}</span>
                  <small>{incident.message}</small>
                </div>
              </td>
              <td><span className={`badge ${SEVERITY_BADGE[incident.severity]}`}>{incident.severity}</span></td>
              <td><span className="badge badge-neutral">{incident.category.replaceAll('_', ' ')}</span></td>
              <td>{formatNumber(incident.occurrenceCount)}</td>
              <td>{formatDate(incident.lastSeenAt)}</td>
              <td><span className={`badge ${STATUS_BADGE[incident.status]}`}>{incident.status}</span></td>
              <td>
                {incident.resolutionType ? (
                  <span className={`badge ${RESOLUTION_BADGE[incident.resolutionType]}`}>
                    {RESOLUTION_LABEL[incident.resolutionType]}
                  </span>
                ) : '—'}
              </td>
              <td>
                <Button variant="secondary" onClick={() => setSelectedId(incident.id)}>View</Button>
              </td>
            </tr>
          ))}
        </Table>

        <Pagination page={data?.meta.page ?? 1} totalPages={data?.meta.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(selectedId)}
        title={detail?.title ?? 'Incident detail'}
        onClose={() => setSelectedId(null)}
        wide
        footer={<Button variant="secondary" onClick={() => setSelectedId(null)}>Close</Button>}
      >
        {detailLoading || !detail ? (
          <div className="incident-loading"><span className="spinner dark" /> Loading incident</div>
        ) : (
          <div className="stack">
            <div className="badge-row">
              <span className={`badge ${SEVERITY_BADGE[detail.severity]}`}>{detail.severity}</span>
              <span className={`badge ${STATUS_BADGE[detail.status]}`}>{detail.status}</span>
              {detail.resolutionType ? (
                <span className={`badge ${RESOLUTION_BADGE[detail.resolutionType]}`}>
                  {RESOLUTION_LABEL[detail.resolutionType]}
                </span>
              ) : null}
              <span className="badge badge-neutral">{detail.category.replaceAll('_', ' ')}</span>
            </div>

            <div className="detail-list">
              <DetailRow label="Message" value={detail.message} />
              <DetailRow label="Endpoint" value={`${detail.method ?? ''} ${detail.path ?? ''}`.trim() || '—'} />
              <DetailRow label="Error code" value={detail.code ?? '—'} />
              <DetailRow label="Status code" value={detail.statusCode ? String(detail.statusCode) : '—'} />
              <DetailRow label="Environment" value={detail.environment} />
              <DetailRow label="Occurrences" value={formatNumber(detail.occurrenceCount)} />
              <DetailRow label="First seen" value={formatDate(detail.firstSeenAt)} />
              <DetailRow label="Last seen" value={formatDate(detail.lastSeenAt)} />
              <DetailRow label="Request ID" value={detail.lastRequestId ?? '—'} />
              <DetailRow label="Affected user" value={detail.affectedUser?.email ?? detail.affectedUser?.id ?? '—'} />
              <DetailRow label="Resolved by" value={detail.resolvedBy?.email ?? (detail.resolutionType === 'SELF_RESOLVED' ? 'System' : '—')} />
              <DetailRow label="Resolution type" value={detail.resolutionType ? RESOLUTION_LABEL[detail.resolutionType] : '—'} />
              <DetailRow label="Resolution note" value={detail.resolutionNote ?? '—'} />
            </div>

            {detail.metadata ? (
              <details className="incident-code-block">
                <summary>Sanitized metadata</summary>
                <pre>{JSON.stringify(detail.metadata, null, 2)}</pre>
              </details>
            ) : null}

            {detail.stackTrace ? (
              <details className="incident-code-block">
                <summary>Stack trace</summary>
                <pre>{detail.stackTrace}</pre>
              </details>
            ) : null}

            <div>
              <h3 className="incident-section-title">Timeline</h3>
              <div className="incident-timeline">
                {detail.events.map((event) => (
                  <div className="incident-event" key={event.id}>
                    <div className="incident-event-dot" />
                    <div>
                      <div className="incident-event-head">
                        <strong>{event.kind.replaceAll('_', ' ')}</strong>
                        <span>{formatDate(event.occurredAt)}</span>
                      </div>
                      <p>{event.message}</p>
                      {event.requestId ? <small className="mono">Request {event.requestId}</small> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {detail.status !== 'RESOLVED' ? (
              <div className="incident-resolve">
                <h3 className="incident-section-title">Resolve incident</h3>
                <Field label="Resolution note" hint="Explain what was done or why this is no longer an issue.">
                  <Textarea
                    rows={3}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Example: Paystack bank directory synced successfully after provider recovery."
                  />
                </Field>
                <Button loading={resolving} onClick={() => void resolveIncident()}>
                  <CheckCircle2 size={15} /> Mark resolved
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </>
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
