import { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus } from 'lucide-react';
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
  formatDate,
  titleCase,
  useToast,
} from '../components/ui';

type TabValue = 'articles' | 'categories' | 'faqs' | 'banners' | 'legal';

export function ContentPage() {
  const [tab, setTab] = useState<TabValue>('articles');
  return (
    <>
      <PageHeader title="Content" subtitle="Articles, categories, FAQs, banners and legal pages." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'articles', label: 'Articles' },
          { value: 'categories', label: 'Categories' },
          { value: 'faqs', label: 'FAQs' },
          { value: 'banners', label: 'Banners' },
          { value: 'legal', label: 'Legal' },
        ]}
      />
      {tab === 'articles' ? <Articles /> : null}
      {tab === 'categories' ? <Categories /> : null}
      {tab === 'faqs' ? <Faqs /> : null}
      {tab === 'banners' ? <Banners /> : null}
      {tab === 'legal' ? <Legal /> : null}
    </>
  );
}

interface ArticleRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  excerpt?: string | null;
  content?: string;
  readTimeMinutes?: number | null;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  category?: { id: string; name: string } | null;
}

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
  _count?: { articles: number };
}

function Articles() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [editing, setEditing] = useState<ArticleRow | 'new' | null>(null);
  const [form, setForm] = useState({ title: '', excerpt: '', content: '', categoryId: '', status: 'DRAFT', scheduledAt: '' });
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<ArticleRow>('/articles', {
    ...(status ? { status } : {}),
    ...(query ? { q: query } : {}),
  }, page);

  useEffect(() => {
    request<CategoryRow[]>({ method: 'GET', url: '/article-categories', params: { limit: 100 } })
      .then((result) => setCategories(result.data))
      .catch(() => undefined);
  }, []);

  function openEditor(row: ArticleRow | 'new') {
    setEditing(row);
    if (row === 'new') {
      setForm({ title: '', excerpt: '', content: '', categoryId: '', status: 'DRAFT', scheduledAt: '' });
    } else {
      setForm({
        title: row.title,
        excerpt: row.excerpt ?? '',
        content: row.content ?? '',
        categoryId: row.category?.id ?? '',
        status: row.status,
        scheduledAt: row.scheduledAt ? row.scheduledAt.slice(0, 16) : '',
      });
    }
  }

  async function save() {
    if (!editing) return;
    setBusy(true);
    try {
      const payload = {
        title: form.title,
        excerpt: form.excerpt || undefined,
        content: form.content,
        status: form.status,
        ...(form.categoryId ? { categoryId: form.categoryId } : {}),
        ...(form.scheduledAt ? { scheduledAt: new Date(form.scheduledAt).toISOString() } : {}),
      };
      if (editing === 'new') {
        await request({ method: 'POST', url: '/articles', data: payload });
        notify('Article created');
      } else {
        await request({ method: 'PATCH', url: `/articles/${editing.id}`, data: payload });
        notify('Article updated');
      }
      setEditing(null);
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: ArticleRow) {
    if (!window.confirm(`Delete “${row.title}”?`)) return;
    try {
      await request({ method: 'DELETE', url: `/articles/${row.id}` });
      notify('Article deleted');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <form className="search-box" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search articles" />
          </form>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Button onClick={() => openEditor('new')}><Plus size={16} /> New article</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Title', 'Category', 'Status', 'Scheduled', 'Published', 'Actions']} loading={loading} empty="No articles yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>
                <div className="cell-stack">
                  <strong>{row.title}</strong>
                  <span>{row.excerpt ?? row.slug}</span>
                </div>
              </td>
              <td>{row.category?.name ?? '—'}</td>
              <td><StatusBadge value={row.status} /></td>
              <td>{formatDate(row.scheduledAt)}</td>
              <td>{formatDate(row.publishedAt, false)}</td>
              <td>
                <div className="row-actions">
                  <Button variant="secondary" onClick={() => openEditor(row)}>Edit</Button>
                  <Button variant="danger" onClick={() => void remove(row)}>Delete</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={Boolean(editing)}
        title={editing === 'new' ? 'New article' : 'Edit article'}
        wide
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={busy} disabled={!form.title || !form.content} onClick={() => void save()}>Save article</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Excerpt"><Input value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="Category">
              <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Uncategorised</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
              </Select>
            </Field>
            <Field label="Schedule publish" hint="Optional. Published articles become visible at this time.">
              <Input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
            </Field>
          </div>
          <Field label="Content" hint="Plain text or HTML."><Textarea rows={12} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}

function Categories() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<CategoryRow>('/article-categories', {}, page);

  async function create() {
    setBusy(true);
    try {
      await request({ method: 'POST', url: '/article-categories', data: form });
      notify('Category created');
      setCreating(false);
      setForm({ name: '', description: '' });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: CategoryRow) {
    if (!window.confirm(`Delete category “${row.name}”?`)) return;
    try {
      await request({ method: 'DELETE', url: `/article-categories/${row.id}` });
      notify('Category deleted');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <Button onClick={() => setCreating(true)}><Plus size={16} /> New category</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Name', 'Slug', 'Description', 'Articles', 'Status', 'Actions']} loading={loading} empty="No categories yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td><strong>{row.name}</strong></td>
              <td className="mono">{row.slug}</td>
              <td>{row.description ?? '—'}</td>
              <td>{row._count?.articles ?? 0}</td>
              <td><StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td><Button variant="danger" onClick={() => void remove(row)}>Delete</Button></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={creating}
        title="New article category"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button loading={busy} disabled={form.name.trim().length < 2} onClick={() => void create()}>Create</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  category?: string | null;
  sortOrder: number;
  isActive: boolean;
}

function Faqs() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [active, setActive] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ question: '', answer: '', category: '', sortOrder: '0' });
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<FaqRow>('/faqs', {
    ...(active ? { isActive: active } : {}),
  }, page);

  async function create() {
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: '/faqs',
        data: { question: form.question, answer: form.answer, ...(form.category ? { category: form.category } : {}), sortOrder: Number(form.sortOrder) },
      });
      notify('FAQ created');
      setCreating(false);
      setForm({ question: '', answer: '', category: '', sortOrder: '0' });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: FaqRow) {
    try {
      await request({ method: 'PATCH', url: `/faqs/${row.id}`, data: { isActive: !row.isActive } });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function remove(row: FaqRow) {
    if (!window.confirm('Delete this FAQ?')) return;
    try {
      await request({ method: 'DELETE', url: `/faqs/${row.id}` });
      notify('FAQ deleted');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <Select value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}>
            <option value="">All</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
          <Button onClick={() => setCreating(true)}><Plus size={16} /> New FAQ</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <Table headers={['Question', 'Category', 'Order', 'Status', 'Actions']} loading={loading} empty="No FAQs yet.">
          {items.map((row) => (
            <tr key={row.id}>
              <td>
                <div className="cell-stack">
                  <strong>{row.question}</strong>
                  <span>{row.answer.slice(0, 100)}</span>
                </div>
              </td>
              <td>{row.category ?? '—'}</td>
              <td>{row.sortOrder}</td>
              <td><StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td>
                <div className="row-actions">
                  <Button variant="secondary" onClick={() => void toggle(row)}>{row.isActive ? 'Disable' : 'Enable'}</Button>
                  <Button variant="danger" onClick={() => void remove(row)}>Delete</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={creating}
        title="New FAQ"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button loading={busy} disabled={form.question.trim().length < 3 || form.answer.trim().length < 3} onClick={() => void create()}>Create</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Question"><Input value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} /></Field>
          <Field label="Answer"><Textarea rows={5} value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="Category"><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
            <Field label="Sort order"><Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
          </div>
        </div>
      </Modal>
    </>
  );
}

interface BannerRow {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl?: string | null;
  placement: string;
  sortOrder: number;
  isActive: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

function Banners() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [active, setActive] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', imageUrl: '', linkUrl: '', placement: 'HOME_HERO', sortOrder: '0' });
  const [busy, setBusy] = useState(false);
  const { items, meta, loading, error, refresh } = usePaginated<BannerRow>('/banners', {
    ...(active ? { isActive: active } : {}),
  }, page);

  async function create() {
    setBusy(true);
    try {
      await request({
        method: 'POST',
        url: '/banners',
        data: {
          title: form.title,
          imageUrl: form.imageUrl,
          ...(form.linkUrl ? { linkUrl: form.linkUrl } : {}),
          placement: form.placement,
          sortOrder: Number(form.sortOrder),
        },
      });
      notify('Banner created');
      setCreating(false);
      setForm({ title: '', imageUrl: '', linkUrl: '', placement: 'HOME_HERO', sortOrder: '0' });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: BannerRow) {
    try {
      await request({ method: 'PATCH', url: `/banners/${row.id}`, data: { isActive: !row.isActive } });
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  async function remove(row: BannerRow) {
    if (!window.confirm('Delete this banner?')) return;
    try {
      await request({ method: 'DELETE', url: `/banners/${row.id}` });
      notify('Banner deleted');
      refresh();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <Card>
        <div className="toolbar">
          <Select value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}>
            <option value="">All</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
          <Button onClick={() => setCreating(true)}><Plus size={16} /> New banner</Button>
        </div>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <div className="banner-grid">
          {items.map((row) => (
            <div className="banner-card" key={row.id}>
              <img src={row.imageUrl} alt={row.title} />
              <div className="banner-body">
                <div className="canned-head">
                  <strong>{row.title}</strong>
                  <StatusBadge value={row.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>
                <span className="pill">{titleCase(row.placement)}</span>
                <div className="row-actions">
                  <Button variant="secondary" onClick={() => void toggle(row)}>{row.isActive ? 'Disable' : 'Enable'}</Button>
                  <Button variant="danger" onClick={() => void remove(row)}>Delete</Button>
                </div>
              </div>
            </div>
          ))}
          {!loading && items.length === 0 ? <p className="muted">No banners yet.</p> : null}
        </div>
        <Pagination page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
      </Card>

      <Modal
        open={creating}
        title="New banner"
        onClose={() => setCreating(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button loading={busy} disabled={!form.title || !form.imageUrl} onClick={() => void create()}>Create</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Image URL"><Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} /></Field>
          <Field label="Link URL"><Input value={form.linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="Placement">
              <Select value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value })}>
                {['HOME_HERO', 'HOME_MIDDLE', 'LISTINGS_TOP', 'SIDEBAR', 'MOBILE'].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
              </Select>
            </Field>
            <Field label="Sort order"><Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
          </div>
        </div>
      </Modal>
    </>
  );
}

function Legal() {
  const { notify } = useToast();
  const [type, setType] = useState<'terms' | 'privacy'>('terms');
  const [form, setForm] = useState({ title: '', content: '', isPublished: true });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load(kind: 'terms' | 'privacy') {
    setLoading(true);
    try {
      const response = await axios.get<{ data: { title: string; content: string } }>(`${apiBaseUrl}/content/legal/${kind}`);
      setForm({ title: response.data.data.title, content: response.data.data.content, isPublished: true });
    } catch {
      setForm({ title: kind === 'terms' ? 'Terms & Conditions' : 'Privacy Policy', content: '', isPublished: true });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(type);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  async function save() {
    setBusy(true);
    try {
      await request({ method: 'PUT', url: `/legal-pages/${type}`, data: form });
      notify('Legal page updated');
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="toolbar">
        <Select value={type} onChange={(e) => setType(e.target.value as 'terms' | 'privacy')}>
          <option value="terms">Terms & Conditions</option>
          <option value="privacy">Privacy Policy</option>
        </Select>
        <label className="checkbox">
          <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Published
        </label>
        <Button loading={busy} disabled={loading || !form.title || !form.content} onClick={() => void save()}>Save page</Button>
      </div>
      <div className="stack">
        <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Content" hint="Plain text or HTML rendered on the public legal page.">
          <Textarea rows={20} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        </Field>
      </div>
    </Card>
  );
}
