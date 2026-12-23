import { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, RefreshCw } from 'lucide-react';
import { apiBaseUrl, errorMessage, request } from '../lib/api';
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
  titleCase,
  useToast,
} from '../components/ui';

type TabValue = 'categories' | 'amenities' | 'locations' | 'banks';

export function ReferencePage() {
  const [tab, setTab] = useState<TabValue>('categories');
  return (
    <>
      <PageHeader title="Reference Data" subtitle="Manage listing categories, amenities, states and LGAs." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'categories', label: 'Categories' },
          { value: 'amenities', label: 'Amenities' },
          { value: 'locations', label: 'Locations' },
          { value: 'banks', label: 'Banks' },
        ]}
      />
      {tab === 'categories' ? <Categories /> : null}
      {tab === 'amenities' ? <Amenities /> : null}
      {tab === 'locations' ? <Locations /> : null}
      {tab === 'banks' ? <Banks /> : null}
    </>
  );
}

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  iconUrl?: string | null;
  listingTypes: string[];
  sortOrder: number;
  isActive: boolean;
  parent?: { id: string; name: string } | null;
  _count?: { listings: number; children: number };
}

const LISTING_TYPES = ['SALE', 'RENT', 'LAND', 'COMMERCIAL'];

function Categories() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [categoryOptions, setCategoryOptions] = useState<CategoryRow[]>([]);
  const [editing, setEditing] = useState<CategoryRow | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [rowAction, setRowAction] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    iconUrl: '',
    parentId: '',
    sortOrder: '0',
    isActive: true,
    listingTypes: [] as string[],
  });
  const { items, meta, loading, error, refresh } = usePaginated<CategoryRow>('/listing-categories', {}, page);

  async function loadOptions() {
    try {
      const result = await request<CategoryRow[]>({
        method: 'GET',
        url: '/listing-categories',
        params: { limit: 100 },
      });
      setCategoryOptions(result.data);
    } catch {
      setCategoryOptions([]);
    }
  }

  useEffect(() => {
    void loadOptions();
  }, []);

  function openNew() {
    setEditing('new');
    setForm({ name: '', slug: '', description: '', iconUrl: '', parentId: '', sortOrder: '0', isActive: true, listingTypes: [] });
  }

  function openEdit(row: CategoryRow) {
    setEditing(row);
    setForm({
      name: row.name,
      slug: row.slug,
      description: row.description ?? '',
      iconUrl: row.iconUrl ?? '',
      parentId: row.parent?.id ?? '',
      sortOrder: String(row.sortOrder),
      isActive: row.isActive,
      listingTypes: row.listingTypes ?? [],
    });
  }

  function toggleType(value: string) {
    setForm((current) => ({
      ...current,
      listingTypes: current.listingTypes.includes(value)
        ? current.listingTypes.filter((item) => item !== value)
        : [...current.listingTypes, value],
    }));
  }

  async function save() {
    if (!editing) return;
    setBusy(true);
    const payload = {
      name: form.name,
      ...(form.slug ? { slug: form.slug } : {}),
      ...(form.description ? { description: form.description } : {}),
      ...(form.iconUrl ? { iconUrl: form.iconUrl } : {}),
      ...(form.parentId ? { parentId: form.parentId } : {}),
      sortOrder: Number(form.sortOrder) || 0,
      isActive: form.isActive,
      listingTypes: form.listingTypes,
    };
    try {
      if (editing === 'new') {
        await request({ method: 'POST', url: '/listing-categories', data: payload });
        notify('Category created');
      } else {
        await request({ method: 'PATCH', url: `/listing-categories/${editing.id}`, data: payload });
        notify('Category updated');
      }
      setEditing(null);
      refresh();
      void loadOptions();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(row: CategoryRow) {
    setRowAction(`${row.id}:toggle`);
    try {
      await request({ method: 'PATCH', url: `/listing-categories/${row.id}`, data: { isActive: !row.isActive } });
      notify(`Category ${row.isActive ? 'disabled' : 'enabled'}`);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setRowAction(null);
    }
  }

  async function remove(row: CategoryRow) {
    if (!window.confirm(`Delete category "${row.name}"?`)) return;
    setRowAction(`${row.id}:delete`);
    try {
      await request({ method: 'DELETE', url: `/listing-categories/${row.id}` });
      notify('Category deleted');
      refresh();
      void loadOptions();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setRowAction(null);
    }
  }

  const editingCategoryId = editing && editing !== 'new' ? editing.id : null;

  return (
    <>
      <Card>
        <div className="toolbar toolbar-end">
          <Button onClick={openNew}><Plus size={15} /> New category</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Name', 'Slug', 'Parent', 'Listing types', 'Listings', 'Status', 'Actions']} loading={loading} empty="No categories yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>
                <div className="cell-stack">
                  <strong>{row.name}</strong>
                  {row.description ? <span>{row.description}</span> : null}
                </div>
              </td>
              <td className="mono">{row.slug}</td>
              <td>{row.parent?.name ?? '—'}</td>
              <td>{row.listingTypes?.length ? row.listingTypes.map(titleCase).join(', ') : '—'}</td>
              <td>{row._count?.listings ?? 0}</td>
              <td><StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td>
                <div className="row-actions">
                  <Button variant="secondary" onClick={() => openEdit(row)}>Edit</Button>
                  <Button variant="ghost" loading={rowAction === `${row.id}:toggle`} onClick={() => void toggleActive(row)}>{row.isActive ? 'Disable' : 'Enable'}</Button>
                  <Button variant="danger" loading={rowAction === `${row.id}:delete`} onClick={() => void remove(row)}>Delete</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(editing)}
        title={editing === 'new' ? 'New category' : 'Edit category'}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={busy} disabled={form.name.trim().length < 2} onClick={() => void save()}>Save</Button>
          </>
        }
      >
        <div className="stack">
          <div className="form-grid">
            <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Slug" hint="Kebab-case. Auto-generated if empty."><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="residential-land" /></Field>
          </div>
          <Field label="Description"><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="Icon URL"><Input value={form.iconUrl} onChange={(e) => setForm({ ...form, iconUrl: e.target.value })} placeholder="https://…" /></Field>
            <Field label="Parent">
              <Select value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                <option value="">None (top level)</option>
                {categoryOptions.filter((item) => item && item.id !== editingCategoryId).map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Sort order"><Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
          </div>
          <Field label="Listing types">
            <div className="chip-row">
              {LISTING_TYPES.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`chip ${form.listingTypes.includes(value) ? 'chip-active' : ''}`}
                  onClick={() => toggleType(value)}
                >
                  {titleCase(value)}
                </button>
              ))}
            </div>
          </Field>
          <label className="checkbox"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
        </div>
      </Modal>
    </>
  );
}

interface AmenityRow {
  id: string;
  name: string;
  slug: string;
  iconUrl?: string | null;
  isActive: boolean;
  _count?: { listings: number };
}

function Amenities() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AmenityRow | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [rowAction, setRowAction] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', slug: '', iconUrl: '', isActive: true });
  const { items, meta, loading, error, refresh } = usePaginated<AmenityRow>('/amenities', {}, page);

  function openNew() {
    setEditing('new');
    setForm({ name: '', slug: '', iconUrl: '', isActive: true });
  }

  function openEdit(row: AmenityRow) {
    setEditing(row);
    setForm({ name: row.name, slug: row.slug, iconUrl: row.iconUrl ?? '', isActive: row.isActive });
  }

  async function save() {
    if (!editing) return;
    setBusy(true);
    const payload = {
      name: form.name,
      ...(form.slug ? { slug: form.slug } : {}),
      ...(form.iconUrl ? { iconUrl: form.iconUrl } : {}),
      isActive: form.isActive,
    };
    try {
      if (editing === 'new') {
        await request({ method: 'POST', url: '/amenities', data: payload });
        notify('Amenity created');
      } else {
        await request({ method: 'PATCH', url: `/amenities/${editing.id}`, data: payload });
        notify('Amenity updated');
      }
      setEditing(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(row: AmenityRow) {
    setRowAction(`${row.id}:toggle`);
    try {
      await request({ method: 'PATCH', url: `/amenities/${row.id}`, data: { isActive: !row.isActive } });
      notify(`Amenity ${row.isActive ? 'disabled' : 'enabled'}`);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setRowAction(null);
    }
  }

  async function remove(row: AmenityRow) {
    if (!window.confirm(`Delete amenity "${row.name}"?`)) return;
    setRowAction(`${row.id}:delete`);
    try {
      await request({ method: 'DELETE', url: `/amenities/${row.id}` });
      notify('Amenity deleted');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setRowAction(null);
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar toolbar-end">
          <Button onClick={openNew}><Plus size={15} /> New amenity</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Name', 'Slug', 'Listings', 'Status', 'Actions']} loading={loading} empty="No amenities yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td><strong>{row.name}</strong></td>
              <td className="mono">{row.slug}</td>
              <td>{row._count?.listings ?? 0}</td>
              <td><StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td>
                <div className="row-actions">
                  <Button variant="secondary" onClick={() => openEdit(row)}>Edit</Button>
                  <Button variant="ghost" loading={rowAction === `${row.id}:toggle`} onClick={() => void toggleActive(row)}>{row.isActive ? 'Disable' : 'Enable'}</Button>
                  <Button variant="danger" loading={rowAction === `${row.id}:delete`} onClick={() => void remove(row)}>Delete</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(editing)}
        title={editing === 'new' ? 'New amenity' : 'Edit amenity'}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={busy} disabled={form.name.trim().length < 2} onClick={() => void save()}>Save</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Slug" hint="Kebab-case. Auto-generated if empty."><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></Field>
          <Field label="Icon URL"><Input value={form.iconUrl} onChange={(e) => setForm({ ...form, iconUrl: e.target.value })} placeholder="https://…" /></Field>
          <label className="checkbox"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
        </div>
      </Modal>
    </>
  );
}

interface StateRow {
  id: string;
  name: string;
  code?: string | null;
  isActive?: boolean;
}

interface LgaRow {
  id: string;
  name: string;
  isActive?: boolean;
}

async function fetchPublic<T>(path: string): Promise<T[]> {
  const response = await axios.get<{ data: T[] }>(`${apiBaseUrl}${path}`);
  return response.data.data;
}

function Locations() {
  const { notify } = useToast();
  const [states, setStates] = useState<StateRow[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [lgas, setLgas] = useState<Record<string, LgaRow[]>>({});
  const [lgaName, setLgaName] = useState('');
  const [loadingLga, setLoadingLga] = useState(false);
  const [loadingStates, setLoadingStates] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function loadStates() {
    setLoadingStates(true);
    try {
      const data = await fetchPublic<StateRow>('/locations/states');
      setStates(data.map((state) => ({ ...state, isActive: state.isActive ?? true })));
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setLoadingStates(false);
    }
  }

  useEffect(() => {
    void loadStates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadLgas(stateId: string) {
    setLoadingLga(true);
    try {
      const data = await fetchPublic<LgaRow>(`/locations/states/${stateId}/lgas`);
      setLgas((current) => ({ ...current, [stateId]: data.map((lga) => ({ ...lga, isActive: lga.isActive ?? true })) }));
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setLoadingLga(false);
    }
  }

  function toggleExpand(stateId: string) {
    if (expanded === stateId) {
      setExpanded(null);
      return;
    }
    setExpanded(stateId);
    if (!lgas[stateId]) void loadLgas(stateId);
  }

  async function toggleState(row: StateRow) {
    const next = !row.isActive;
    setBusyKey(`state:${row.id}`);
    try {
      await request({ method: 'PATCH', url: `/locations/states/${row.id}`, data: { isActive: next } });
      setStates((current) => current.map((state) => (state.id === row.id ? { ...state, isActive: next } : state)));
      notify(`State ${next ? 'enabled' : 'disabled'}`);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusyKey(null);
    }
  }

  async function addLga(stateId: string) {
    if (lgaName.trim().length < 2) return;
    setBusyKey(`add:${stateId}`);
    try {
      await request({ method: 'POST', url: `/locations/states/${stateId}/lgas`, data: { name: lgaName.trim() } });
      notify('LGA added');
      setLgaName('');
      void loadLgas(stateId);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleLga(stateId: string, lga: LgaRow) {
    const next = !lga.isActive;
    setBusyKey(`lga:${lga.id}`);
    try {
      await request({ method: 'PATCH', url: `/locations/lgas/${lga.id}`, data: { isActive: next } });
      setLgas((current) => ({
        ...current,
        [stateId]: (current[stateId] ?? []).map((item) => (item.id === lga.id ? { ...item, isActive: next } : item)),
      }));
      notify(`LGA ${next ? 'enabled' : 'disabled'}`);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <Card>
      <Table headers={['State', 'Code', 'LGAs', 'Status', '']} loading={loadingStates} empty="No states seeded.">
        {states.map((row) => (
          <StateRowView
            key={row.id}
            state={row}
            expanded={expanded === row.id}
            lgas={lgas[row.id]}
            loading={loadingLga && expanded === row.id}
            busyKey={busyKey}
            onToggleExpand={() => toggleExpand(row.id)}
            onToggleState={() => void toggleState(row)}
            lgaName={lgaName}
            onLgaNameChange={setLgaName}
            onAddLga={() => void addLga(row.id)}
            onToggleLga={(lga) => void toggleLga(row.id, lga)}
          />
        ))}
      </Table>
    </Card>
  );
}

function StateRowView({
  state,
  expanded,
  lgas,
  loading,
  busyKey,
  onToggleExpand,
  onToggleState,
  lgaName,
  onLgaNameChange,
  onAddLga,
  onToggleLga,
}: {
  state: StateRow;
  expanded: boolean;
  lgas?: LgaRow[];
  loading: boolean;
  busyKey: string | null;
  onToggleExpand: () => void;
  onToggleState: () => void;
  lgaName: string;
  onLgaNameChange: (value: string) => void;
  onAddLga: () => void;
  onToggleLga: (lga: LgaRow) => void;
}) {
  const togglingState = busyKey === `state:${state.id}`;
  const addingLga = busyKey === `add:${state.id}`;
  const togglingLga = busyKey?.startsWith('lga:') ?? false;
  return (
    <>
      <tr>
        <td><strong>{state.name}</strong></td>
        <td>{state.code ?? '—'}</td>
        <td>{lgas ? lgas.length : '—'}</td>
        <td><StatusBadge value={state.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
        <td>
          <div className="row-actions">
            <Button variant="secondary" onClick={onToggleExpand}>{expanded ? 'Hide LGAs' : 'LGAs'}</Button>
            <Button variant="ghost" loading={togglingState} onClick={onToggleState}>{state.isActive ? 'Disable' : 'Enable'}</Button>
          </div>
        </td>
      </tr>
      {expanded ? (
        <tr>
          <td colSpan={5}>
            <div className="subpanel">
              <div className="toolbar">
                <Input placeholder="New LGA name" value={lgaName} onChange={(e) => onLgaNameChange(e.target.value)} />
                <Button loading={addingLga} onClick={onAddLga} disabled={lgaName.trim().length < 2}><Plus size={15} /> Add LGA</Button>
              </div>
              {loading ? <div className="muted"><span className="spinner dark" /> Loading LGAs…</div> : null}
              {!loading && lgas && lgas.length === 0 ? <div className="muted">No LGAs in this state.</div> : null}
              <div className="chip-row">
                {(lgas ?? []).map((lga) => {
                  const chipBusy = busyKey === `lga:${lga.id}`;
                  return (
                    <button
                      key={lga.id}
                      type="button"
                      className={`chip ${lga.isActive === false ? 'chip-muted' : 'chip-active'}`}
                      onClick={() => onToggleLga(lga)}
                      disabled={togglingLga}
                      aria-busy={chipBusy}
                      title="Click to toggle active"
                    >
                      {chipBusy ? <span className="spinner" /> : null}
                      {lga.name}
                    </button>
                  );
                })}
              </div>
              <small className="muted">Click an LGA chip to enable or disable it.</small>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Banks() {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    synced: number;
    created: number;
    updated: number;
    deactivated: number;
    duplicatesSkipped: number;
  } | null>(null);

  async function sync() {
    setBusy(true);
    setResult(null);
    try {
      const response = await request<{
        synced: number;
        created: number;
        updated: number;
        deactivated: number;
        duplicatesSkipped: number;
      }>({ method: 'POST', url: '/banks/sync' });
      setResult(response.data);
      notify(`Bank directory synced - ${response.data.synced} processed`);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="stack">
        <h3>Bank directory</h3>
        <p className="muted">Pull the latest bank list from the payment provider. Existing banks are preserved and new banks are added.</p>
        <div>
          <Button loading={busy} onClick={() => void sync()}><RefreshCw size={15} /> Sync from provider</Button>
        </div>
        {result ? (
          <div className="alert alert-success">
            Sync complete — {result.synced} bank{result.synced === 1 ? '' : 's'} processed.
            <div className="badge-row" style={{ marginTop: 8 }}>
              <span className="badge badge-success">{result.created} added</span>
              <span className="badge badge-neutral">{result.updated} updated</span>
              <span className="badge badge-warning">{result.deactivated} deactivated</span>
              <span className="badge badge-neutral">{result.duplicatesSkipped} duplicates skipped</span>
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
