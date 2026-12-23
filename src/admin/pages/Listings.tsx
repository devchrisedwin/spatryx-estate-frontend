import { useState, type ReactNode } from 'react';
import { CheckCircle2, Eye, MapPin, Star, XCircle, ShieldCheck } from 'lucide-react';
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

interface ListingRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  listingType: string;
  priceKobo: string;
  isFeatured: boolean;
  isVerified: boolean;
  verificationLevel?: string | null;
  requiresManualReview: boolean;
  publishedAt?: string | null;
  expiresAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  agent: { id: string; email?: string | null; firstName?: string | null; lastName?: string | null; phone?: string | null };
  state?: { id: string; name: string } | null;
  photos: { url: string }[];
}

interface ListingDetail extends ListingRow {
  description?: string | null;
  address?: string | null;
  category?: { name: string } | null;
  lga?: { name: string } | null;
  photos: { id: string; url: string; isCover: boolean }[];
  amenities: { amenity: { id: string; name: string } }[];
  _count: { deals: number; conversations: number; savedBy: number; views: number };
}

const STATUSES = ['draft', 'pending_review', 'published', 'rejected', 'expired', 'archived', 'sold', 'rented', 'delisted'];

export function ListingsPage() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [detail, setDetail] = useState<ListingDetail | null>(null);
  const [rejecting, setRejecting] = useState<ListingRow | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const { items, meta, loading, error, refresh } = usePaginated<ListingRow>('/listings', {
    ...(status ? { status } : {}),
    ...(query ? { q: query } : {}),
    ...(stateFilter ? { state: stateFilter } : {}),
  }, page);

  async function openDetail(row: ListingRow) {
    try {
      const result = await request<ListingDetail>({ method: 'GET', url: `/listings/${row.id}` });
      setDetail(result.data);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function act(row: ListingRow, action: 'approve' | 'verify') {
    setBusy(true);
    try {
      if (action === 'approve') {
        await request({ method: 'POST', url: `/listings/${row.id}/approve` });
      } else {
        await request({ method: 'POST', url: `/listings/${row.id}/verify`, data: { level: 'verified' } });
      }
      notify(action === 'approve' ? 'Listing approved and published' : 'Listing verified');
      setDetail(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggleFeatured(row: ListingRow) {
    try {
      await request({ method: 'PATCH', url: `/listings/${row.id}/feature`, data: { featured: !row.isFeatured } });
      notify(row.isFeatured ? 'Listing unfeatured' : 'Listing featured');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function submitReject() {
    if (!rejecting) return;
    setBusy(true);
    try {
      await request({ method: 'POST', url: `/listings/${rejecting.id}/reject`, data: { reason } });
      notify('Listing rejected and agent notified');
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

  return (
    <>
      <PageHeader
        title="Listings moderation"
        subtitle="Approve, reject, verify and feature property listings across the marketplace."
      />
      <Card>
        <div className="toolbar">
          <form className="search-box" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, slug or description" />
          </form>
          <Select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Input value={stateFilter} onChange={(event) => { setStateFilter(event.target.value); setPage(1); }} placeholder="Filter by state" />
          <Button variant="secondary" onClick={() => void refresh()}>Refresh</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Listing', 'Agent', 'Price', 'Status', 'Flags', 'Created', 'Actions']} loading={loading} empty="No listings match these filters.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>
                <div className="listing-cell">
                  {row.photos[0]?.url ? <img src={row.photos[0].url} alt="" /> : <div className="thumb-fallback" />}
                  <div className="cell-stack">
                    <strong>{row.title}</strong>
                    <span>{titleCase(row.listingType)} · {row.state?.name ?? '—'}</span>
                  </div>
                </div>
              </td>
              <td>
                <div className="cell-stack">
                  <span>{`${row.agent.firstName ?? ''} ${row.agent.lastName ?? ''}`.trim() || 'Agent'}</span>
                  <small>{row.agent.email ?? row.agent.phone}</small>
                </div>
              </td>
              <td className="strong">{formatMoney(row.priceKobo)}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>
                <div className="badge-row">
                  {row.isFeatured ? <span className="pill pill-amber"><Star size={12} /> Featured</span> : null}
                  {row.isVerified ? <span className="pill pill-green"><ShieldCheck size={12} /> Verified</span> : null}
                </div>
              </td>
              <td>{formatDate(row.createdAt, false)}</td>
              <td>
                <div className="row-actions">
                  <button className="icon-btn" title="View" onClick={() => void openDetail(row)}><Eye size={16} /></button>
                  {row.status === 'PENDING_REVIEW' ? (
                    <>
                      <button className="icon-btn success" title="Approve" onClick={() => void act(row, 'approve')}><CheckCircle2 size={16} /></button>
                      <button className="icon-btn danger" title="Reject" onClick={() => { setRejecting(row); setReason(''); }}><XCircle size={16} /></button>
                    </>
                  ) : null}
                  <button className="icon-btn" title={row.isFeatured ? 'Unfeature' : 'Feature'} onClick={() => void toggleFeatured(row)}>
                    <Star size={16} fill={row.isFeatured ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(detail)}
        title="Listing details"
        wide
        onClose={() => setDetail(null)}
        footer={
          detail ? (
            <>
              <Button variant="secondary" onClick={() => void act(detail, 'verify')} loading={busy}>Verify listing</Button>
              {detail.status === 'PENDING_REVIEW' ? (
                <>
                  <Button variant="danger" onClick={() => { setRejecting(detail); setDetail(null); setReason(''); }}>Reject</Button>
                  <Button onClick={() => void act(detail, 'approve')} loading={busy}>Approve & publish</Button>
                </>
              ) : null}
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="stack">
            <div className="gallery">
              {detail.photos.slice(0, 5).map((photo) => (
                <img key={photo.id} src={photo.url} alt="" />
              ))}
            </div>
            <div className="detail-grid">
              <Detail label="Title" value={detail.title} />
              <Detail label="Status" value={<StatusBadge value={detail.status} />} />
              <Detail label="Type" value={titleCase(detail.listingType)} />
              <Detail label="Price" value={formatMoney(detail.priceKobo)} />
              <Detail label="Location" value={<span><MapPin size={13} /> {detail.state?.name ?? '—'}{detail.lga ? `, ${detail.lga.name}` : ''}</span>} />
              <Detail label="Category" value={detail.category?.name ?? '—'} />
              <Detail label="Agent" value={`${detail.agent.firstName ?? ''} ${detail.agent.lastName ?? ''}`.trim() || detail.agent.email || '—'} />
              <Detail label="Views" value={String(detail._count.views)} />
              <Detail label="Conversations" value={String(detail._count.conversations)} />
              <Detail label="Deals" value={String(detail._count.deals)} />
              <Detail label="Published" value={formatDate(detail.publishedAt, false)} />
              <Detail label="Expires" value={formatDate(detail.expiresAt, false)} />
            </div>
            {detail.description ? <p className="prose">{detail.description}</p> : null}
            {detail.rejectionReason ? <div className="alert alert-error">{detail.rejectionReason}</div> : null}
            <div>
              <h3>Amenities</h3>
              <div className="badge-row">
                {detail.amenities.map(({ amenity }) => <span key={amenity.id} className="pill">{amenity.name}</span>)}
                {detail.amenities.length === 0 ? <span className="muted">None listed</span> : null}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        title="Reject listing"
        onClose={() => setRejecting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => void submitReject()}>Reject listing</Button>
          </>
        }
      >
        <Field label="Reason" hint="The agent receives this reason as a notification.">
          <Textarea rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain why this listing cannot be published…" />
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
