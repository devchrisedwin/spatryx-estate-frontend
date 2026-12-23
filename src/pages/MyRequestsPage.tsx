import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CreditCard, FileText, Loader2, RefreshCw } from 'lucide-react';
import { Alert, EmptyState, Spinner } from '../components/ui';
import { errorMessage, request } from '../lib/api';
import { formatDate, formatDateTime, formatMoney, humanize } from '../lib/format';
import type { PaymentIntent, ServiceRequestSummary } from '../lib/types';

export function MyRequestsPage() {
  const [items, setItems] = useState<ServiceRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await request<ServiceRequestSummary[]>({
        url: '/service-requests',
        params: { page: 1, limit: 20 },
      });
      setItems(result.data);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const pay = async (item: ServiceRequestSummary) => {
    setPayingId(item.id);
    setError(null);
    setNotice(null);
    try {
      const result = await request<PaymentIntent>({
        url: `/service-requests/${item.id}/pay`,
        method: 'POST',
      });
      if (result.data.checkout?.authorizationUrl) {
        window.location.assign(result.data.checkout.authorizationUrl);
        return;
      }
      setNotice('Payment is not available right now. Please try again later or contact support.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPayingId(null);
    }
  };

  return (
    <section className="section account-section">
      <div className="container">
        <div className="account-heading">
          <div>
            <span className="eyebrow">Your account</span>
            <h1>Service requests</h1>
            <p>Track every request, complete pending payments, and keep your property records together.</p>
          </div>
          <div className="account-actions">
            <button className="button secondary" type="button" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={16} aria-hidden="true" />
              Refresh
            </button>
            <Link className="button primary" to="/services">
              Book a service
            </Link>
          </div>
        </div>

        {error ? <Alert>{error}</Alert> : null}
        {notice ? <Alert tone="info">{notice}</Alert> : null}

        {loading ? (
          <Spinner label="Loading your service requests" />
        ) : items.length === 0 ? (
          <EmptyState
            title="No service requests yet"
            description="When you book a property service, it will appear here with its payment and delivery status."
            action={
              <Link className="button primary" to="/services">
                Explore services
              </Link>
            }
          />
        ) : (
          <div className="request-list">
            {items.map((item) => (
              <article className="request-card" key={item.id}>
                <div className="request-main">
                  <span className="request-icon">
                    <FileText size={21} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="request-title-row">
                      <h2>{item.service.name}</h2>
                      <span className={`status status-${item.status.toLowerCase()}`}>
                        {item.statusLabel ?? humanize(item.status)}
                      </span>
                    </div>
                    <p className="muted">
                      Reference {item.reference} · {formatMoney(item.agreedPriceKobo)}
                    </p>
                    <div className="request-meta">
                      <span>
                        <CalendarDays size={15} aria-hidden="true" />
                        Requested {formatDateTime(item.createdAt)}
                      </span>
                      <span>Scheduled: {formatDate(item.scheduledAt)}</span>
                    </div>
                  </div>
                </div>
                <div className="request-actions">
                  {item.status === 'AWAITING_PAYMENT' ? (
                    <button
                      className="button primary small"
                      type="button"
                      onClick={() => void pay(item)}
                      disabled={payingId === item.id}
                    >
                      {payingId === item.id ? (
                        <Loader2 className="spin" size={16} aria-hidden="true" />
                      ) : (
                        <CreditCard size={16} aria-hidden="true" />
                      )}
                      {payingId === item.id ? 'Starting payment...' : 'Pay now'}
                    </button>
                  ) : null}
                  <Link className="button ghost small" to={`/services/${item.service.slug}`}>
                    View service
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
