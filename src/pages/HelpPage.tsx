import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, LifeBuoy, Mail, Search } from 'lucide-react';
import { Alert, EmptyState, Spinner } from '../components/ui';
import { errorMessage, request } from '../lib/api';
import type { Faq } from '../lib/types';

export function HelpPage() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    request<Faq[]>({ url: '/help/faqs' })
      .then((result) => {
        if (active) setFaqs(result.data);
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const grouped = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = faqs.filter(
      (faq) =>
        !needle ||
        faq.question.toLowerCase().includes(needle) ||
        faq.answer.toLowerCase().includes(needle),
    );
    const groups = new Map<string, Faq[]>();
    for (const faq of filtered) {
      const key = faq.category ?? 'General';
      const existing = groups.get(key) ?? [];
      existing.push(faq);
      groups.set(key, existing);
    }
    return [...groups.entries()];
  }, [faqs, query]);

  return (
    <>
      <section className="page-hero help-hero">
        <div className="container">
          <span className="eyebrow light">Help center</span>
          <h1>How can we help?</h1>
          <p>Find answers about booking services, payments, and managing your Spatryx account.</p>
          <label className="hero-search compact">
            <Search size={20} aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search frequently asked questions"
              aria-label="Search frequently asked questions"
            />
          </label>
        </div>
      </section>

      <section className="section">
        <div className="container help-layout">
          <div className="faq-column">
            {error ? <Alert>{error}</Alert> : null}
            {loading ? (
              <Spinner label="Loading help topics" />
            ) : grouped.length === 0 ? (
              <EmptyState
                title="No answers match your search"
                description="Try a different question or contact support and we will help you directly."
              />
            ) : (
              grouped.map(([category, items]) => (
                <div className="faq-group" key={category}>
                  <h2>{category}</h2>
                  <div className="faq-list">
                    {items.map((faq) => {
                      const open = openId === faq.id;
                      return (
                        <article className={open ? 'faq-item open' : 'faq-item'} key={faq.id}>
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => setOpenId(open ? null : faq.id)}
                          >
                            <span>{faq.question}</span>
                            <ChevronDown size={19} aria-hidden="true" />
                          </button>
                          {open ? <p>{faq.answer}</p> : null}
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <aside className="help-aside">
            <div className="panel compact">
              <span className="panel-icon">
                <LifeBuoy size={21} aria-hidden="true" />
              </span>
              <h2>Still need help?</h2>
              <p>
                Our support team can help with booking issues, payments, and account questions.
              </p>
              <a className="button primary full" href="mailto:support@spatryx.com">
                <Mail size={16} aria-hidden="true" />
                Contact support
              </a>
            </div>
            <div className="panel compact tinted">
              <h2>Before you book</h2>
              <p>
                Check the service summary, what is included, and the expected process so you know
                exactly what to expect.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
