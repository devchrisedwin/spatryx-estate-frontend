import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react';
import { Alert, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { ApiError, errorMessage, request } from '../lib/api';
import {
  formatDate,
  formatMoney,
  formatServicePrice,
  humanize,
  normalizeSteps,
  normalizeStringList,
} from '../lib/format';
import type {
  LgaOption,
  PaymentIntent,
  ServiceDetail as ServiceDetailType,
  ServiceRequestSummary,
  StateOption,
} from '../lib/types';

interface BookingForm {
  contactPhone: string;
  propertyAddress: string;
  preferredDate: string;
  stateId: string;
  lgaId: string;
  notes: string;
}

const EMPTY_FORM: BookingForm = {
  contactPhone: '',
  propertyAddress: '',
  preferredDate: '',
  stateId: '',
  lgaId: '',
  notes: '',
};

export function ServiceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [service, setService] = useState<ServiceDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [states, setStates] = useState<StateOption[]>([]);
  const [lgas, setLgas] = useState<LgaOption[]>([]);
  const [form, setForm] = useState<BookingForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdRequest, setCreatedRequest] = useState<ServiceRequestSummary | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setLoadError(null);
    setService(null);
    setCreatedRequest(null);

    request<ServiceDetailType>({ url: `/services/${encodeURIComponent(slug)}` })
      .then((result) => {
        if (active) setService(result.data);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError instanceof ApiError && requestError.status === 404) {
          setLoadError('This service could not be found. It may have been removed or renamed.');
        } else {
          setLoadError(errorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    request<StateOption[]>({ url: '/locations/states' })
      .then((result) => setStates(result.data))
      .catch(() => setStates([]));
  }, []);

  useEffect(() => {
    setForm((current) => ({
      ...current,
      contactPhone: current.contactPhone || user?.phone || '',
    }));
  }, [user]);

  const selectState = async (stateId: string) => {
    setForm((current) => ({ ...current, stateId, lgaId: '' }));
    setLgas([]);
    if (!stateId) return;
    try {
      const result = await request<LgaOption[]>({ url: `/locations/states/${stateId}/lgas` });
      setLgas(result.data);
    } catch {
      setLgas([]);
    }
  };

  const startPayment = async (requestId: string) => {
    setPaymentLoading(true);
    setPaymentError(null);
    try {
      const result = await request<PaymentIntent>({
        url: `/service-requests/${requestId}/pay`,
        method: 'POST',
      });
      if (result.data.checkout?.authorizationUrl) {
        window.location.assign(result.data.checkout.authorizationUrl);
        return;
      }
      setPaymentError(
        'Your request was created, but online checkout is not available right now. Retry payment below or contact support.',
      );
    } catch (requestError) {
      setPaymentError(
        `${errorMessage(requestError)} Your request was saved, so you can retry payment without booking again.`,
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  const submitBooking = async (event: FormEvent) => {
    event.preventDefault();
    if (!service) return;

    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    if (form.contactPhone.trim().length < 7) {
      setFormError('Enter a contact phone number so the provider can reach you.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const payload = {
        contactPhone: form.contactPhone.trim(),
        ...(form.propertyAddress.trim() ? { propertyAddress: form.propertyAddress.trim() } : {}),
        ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
        ...(form.preferredDate ? { preferredDate: new Date(form.preferredDate).toISOString() } : {}),
        ...(form.stateId ? { stateId: form.stateId } : {}),
        ...(form.lgaId ? { lgaId: form.lgaId } : {}),
      };

      const result = await request<ServiceRequestSummary>({
        url: `/services/${service.slug}/requests`,
        method: 'POST',
        data: payload,
      });
      setCreatedRequest(result.data);
      localStorage.setItem('spatryx_last_service_request', result.data.id);
      await startPayment(result.data.id);
    } catch (requestError) {
      setFormError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="section">
        <div className="container">
          <Spinner label="Loading service details" />
        </div>
      </section>
    );
  }

  if (loadError || !service) {
    return (
      <section className="section">
        <div className="container narrow">
          <div className="empty-state elevated">
            <h1>Service unavailable</h1>
            <p>{loadError ?? 'This service could not be loaded.'}</p>
            <Link className="button primary" to="/services">
              Back to services
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const inclusions = normalizeStringList(service.inclusions);
  const steps = normalizeSteps(service.processSteps);
  const providers = service.providerServices ?? [];
  const isBusy = submitting || paymentLoading;

  return (
    <>
      <section className="service-hero">
        <div className="container">
          <Link className="back-link" to="/services">
            <ArrowLeft size={16} aria-hidden="true" />
            All services
          </Link>
          <div className="service-hero-grid">
            <div>
              <div className="service-title-row">
                <span className="service-icon large">
                  {service.iconUrl ? <img src={service.iconUrl} alt="" /> : <ShieldCheck size={30} />}
                </span>
                <div>
                  {service.category ? <span className="pill soft">{service.category.name}</span> : null}
                  <h1>{service.name}</h1>
                </div>
              </div>
              <p className="service-lede">
                {service.summary ?? 'A trusted property service delivered by verified Spatryx professionals.'}
              </p>
              <div className="service-badges">
                <span>
                  <BadgeCheck size={16} aria-hidden="true" />
                  Verified providers
                </span>
                <span>
                  <ShieldCheck size={16} aria-hidden="true" />
                  Secure payment
                </span>
                <span>
                  <Clock3 size={16} aria-hidden="true" />
                  Progress tracking
                </span>
              </div>
            </div>
            <div className="price-card">
              <span>Starting from</span>
              <strong>{formatServicePrice(service.basePriceKobo, service.currency, service.unit)}</strong>
              <p>Final scope and timing are confirmed when you submit your request.</p>
              <a className="button primary full" href="#booking">
                Book this service
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="section service-content">
        <div className="container service-layout">
          <div className="service-main">
            <article className="panel">
              <h2>About this service</h2>
              <p className="pre-line">
                {service.description ??
                  'This service connects you with a verified property professional who can help you complete the next step with confidence.'}
              </p>
            </article>

            {inclusions.length > 0 ? (
              <article className="panel">
                <h2>What is included</h2>
                <ul className="check-list">
                  {inclusions.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={18} aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ) : null}

            {steps.length > 0 ? (
              <article className="panel">
                <h2>How the service works</h2>
                <ol className="process-list">
                  {steps.map((step, index) => (
                    <li key={`${step.title}-${index}`}>
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <div>
                        <strong>{step.title}</strong>
                        {step.description ? <p>{step.description}</p> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </article>
            ) : null}

            {providers.length > 0 ? (
              <article className="panel">
                <h2>Available providers</h2>
                <div className="provider-list">
                  {providers.slice(0, 4).map(({ provider, customPriceKobo }) => (
                    <div className="provider-row" key={provider.id}>
                      <span className="provider-avatar">
                        <UserRound size={20} aria-hidden="true" />
                      </span>
                      <div className="provider-info">
                        <strong>{provider.businessName}</strong>
                        <span>
                          <Star size={14} aria-hidden="true" />
                          {provider.ratingAvg ? Number(provider.ratingAvg).toFixed(1) : 'New'} (
                          {provider.ratingCount} reviews) · {provider.completedJobs} completed
                        </span>
                      </div>
                      {customPriceKobo ? <strong>{formatMoney(customPriceKobo)}</strong> : null}
                    </div>
                  ))}
                </div>
              </article>
            ) : null}
          </div>

          <aside className="booking-column" id="booking">
            <div className="booking-card">
              {createdRequest ? (
                <div className="booking-success">
                  <span className="success-icon">
                    <CheckCircle2 size={28} aria-hidden="true" />
                  </span>
                  <h2>Request created</h2>
                  <p>
                    Reference <strong>{createdRequest.reference}</strong>
                  </p>
                  <dl>
                    <div>
                      <dt>Service</dt>
                      <dd>{createdRequest.service.name}</dd>
                    </div>
                    <div>
                      <dt>Amount</dt>
                      <dd>{formatMoney(createdRequest.agreedPriceKobo ?? service.basePriceKobo)}</dd>
                    </div>
                    <div>
                      <dt>Status</dt>
                      <dd>{humanize(createdRequest.status)}</dd>
                    </div>
                    <div>
                      <dt>Scheduled</dt>
                      <dd>{formatDate(createdRequest.scheduledAt)}</dd>
                    </div>
                  </dl>

                  {paymentLoading ? (
                    <div className="payment-loading">
                      <Loader2 className="spin" size={20} aria-hidden="true" />
                      Redirecting to secure payment...
                    </div>
                  ) : null}

                  {paymentError ? (
                    <Alert tone="info">
                      <p>{paymentError}</p>
                      <button
                        className="button primary full"
                        type="button"
                        onClick={() => startPayment(createdRequest.id)}
                      >
                        Retry payment
                      </button>
                    </Alert>
                  ) : null}

                  <div className="stacked-actions">
                    <Link className="button secondary full" to="/account/requests">
                      View my requests
                    </Link>
                    <button
                      className="button ghost full"
                      type="button"
                      onClick={() => {
                        setCreatedRequest(null);
                        setPaymentError(null);
                      }}
                    >
                      Book another service
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={submitBooking}>
                  <div className="booking-heading">
                    <div>
                      <span>Book a service</span>
                      <h2>{service.name}</h2>
                    </div>
                    <strong>{formatServicePrice(service.basePriceKobo, service.currency, service.unit)}</strong>
                  </div>

                  {!user ? (
                    <Alert tone="info">
                      You will be asked to sign in before the request is submitted.
                    </Alert>
                  ) : null}
                  {formError ? <Alert>{formError}</Alert> : null}

                  <label className="field">
                    <span>
                      <Phone size={16} aria-hidden="true" />
                      Contact phone
                    </span>
                    <input
                      type="tel"
                      required
                      value={form.contactPhone}
                      onChange={(event) => setForm({ ...form, contactPhone: event.target.value })}
                      placeholder="+2348012345678"
                    />
                  </label>

                  <label className="field">
                    <span>
                      <MapPin size={16} aria-hidden="true" />
                      Property address
                    </span>
                    <input
                      value={form.propertyAddress}
                      onChange={(event) => setForm({ ...form, propertyAddress: event.target.value })}
                      placeholder="Street, area, landmark"
                    />
                  </label>

                  <div className="field-row">
                    <label className="field">
                      <span>State</span>
                      <select value={form.stateId} onChange={(event) => void selectState(event.target.value)}>
                        <option value="">Select state</option>
                        {states.map((state) => (
                          <option key={state.id} value={state.id}>
                            {state.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>LGA</span>
                      <select
                        value={form.lgaId}
                        disabled={!form.stateId || lgas.length === 0}
                        onChange={(event) => setForm({ ...form, lgaId: event.target.value })}
                      >
                        <option value="">Select LGA</option>
                        {lgas.map((lga) => (
                          <option key={lga.id} value={lga.id}>
                            {lga.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="field">
                    <span>
                      <CalendarDays size={16} aria-hidden="true" />
                      Preferred date
                    </span>
                    <input
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      value={form.preferredDate}
                      onChange={(event) => setForm({ ...form, preferredDate: event.target.value })}
                    />
                  </label>

                  <label className="field">
                    <span>Notes for the provider</span>
                    <textarea
                      rows={4}
                      value={form.notes}
                      onChange={(event) => setForm({ ...form, notes: event.target.value })}
                      placeholder="Tell us anything that will help with this service."
                    />
                  </label>

                  <button className="button primary full" type="submit" disabled={isBusy}>
                    {submitting ? (
                      <>
                        <Loader2 className="spin" size={18} aria-hidden="true" />
                        Creating request...
                      </>
                    ) : paymentLoading ? (
                      <>
                        <Loader2 className="spin" size={18} aria-hidden="true" />
                        Starting payment...
                      </>
                    ) : user ? (
                      'Continue to payment'
                    ) : (
                      'Sign in to book'
                    )}
                  </button>
                  <p className="fine-print">
                    By continuing you agree to our{' '}
                    <Link to="/terms">terms of service</Link> and{' '}
                    <Link to="/privacy">privacy policy</Link>.
                  </p>
                </form>
              )}
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
