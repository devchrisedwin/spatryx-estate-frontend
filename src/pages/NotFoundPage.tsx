import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="section">
      <div className="container narrow">
        <div className="empty-state elevated not-found">
          <span className="eyebrow">404</span>
          <h1>That page has moved on</h1>
          <p>The link may be out of date, or the page may no longer exist.</p>
          <div className="stacked-actions">
            <Link className="button primary full" to="/">
              Back to home
            </Link>
            <Link className="button secondary full" to="/services">
              Browse property services
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
