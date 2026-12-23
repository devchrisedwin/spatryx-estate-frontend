import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Mail, ShieldCheck } from 'lucide-react';
import { Spinner } from '../components/ui';
import { errorMessage, request } from '../lib/api';
import { formatDateTime } from '../lib/format';
import type { LegalPage as LegalPageType } from '../lib/types';

function renderContent(content: string): ReactNode[] {
  const lines = content.split(/\r?\n/);
  const nodes: ReactNode[] = [];
  let paragraph: string[] = [];
  let bullets: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      nodes.push(<p key={`p-${nodes.length}`}>{paragraph.join(' ')}</p>);
      paragraph = [];
    }
  };

  const flushBullets = () => {
    if (bullets.length > 0) {
      nodes.push(
        <ul key={`ul-${nodes.length}`}>
          {bullets.map((bullet, index) => (
            <li key={`${bullet}-${index}`}>{bullet}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      flushBullets();
      continue;
    }

    if (line.startsWith('# ')) {
      flushParagraph();
      flushBullets();
      continue;
    }

    if (line.startsWith('## ')) {
      flushParagraph();
      flushBullets();
      nodes.push(<h2 key={`h2-${nodes.length}`}>{line.slice(3)}</h2>);
      continue;
    }

    if (line.startsWith('### ')) {
      flushParagraph();
      flushBullets();
      nodes.push(<h3 key={`h3-${nodes.length}`}>{line.slice(4)}</h3>);
      continue;
    }

    if (line.startsWith('- ')) {
      flushParagraph();
      bullets.push(line.slice(2));
      continue;
    }

    flushBullets();
    paragraph.push(line);
  }

  flushParagraph();
  flushBullets();
  return nodes;
}

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const [page, setPage] = useState<LegalPageType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    request<LegalPageType>({ url: `/legal/${type}` })
      .then((result) => {
        if (active) setPage(result.data);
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
  }, [type]);

  if (loading) {
    return (
      <section className="section">
        <div className="container">
          <Spinner label="Loading policy" />
        </div>
      </section>
    );
  }

  if (error || !page) {
    return (
      <section className="section">
        <div className="container narrow">
          <div className="empty-state elevated">
            <h1>Policy unavailable</h1>
            <p>{error ?? 'This page could not be loaded right now.'}</p>
            <Link className="button primary" to="/">
              Back to home
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section legal-section">
      <div className="container legal-layout">
        <article className="legal-document">
          <span className="eyebrow">Legal</span>
          <h1>{page.title}</h1>
          <span className="legal-updated">
            <CalendarDays size={15} aria-hidden="true" />
            Last updated {formatDateTime(page.updatedAt)}
          </span>
          <div className="prose">{renderContent(page.content)}</div>
        </article>
        <aside className="legal-aside">
          <div className="panel compact">
            <span className="panel-icon">
              <ShieldCheck size={21} aria-hidden="true" />
            </span>
            <h2>Your privacy matters</h2>
            <p>
              We only use your information to operate Spatryx, process payments, and keep the
              marketplace safe.
            </p>
          </div>
          <div className="panel compact">
            <span className="panel-icon">
              <Mail size={21} aria-hidden="true" />
            </span>
            <h2>Questions?</h2>
            <p>Contact our support team for help with your account or this policy.</p>
            <a href="mailto:support@spatryx.com">support@spatryx.com</a>
          </div>
          <div className="legal-links">
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of service</Link>
            <Link to="/help">Help center</Link>
          </div>
        </aside>
      </div>
    </section>
  );
}
