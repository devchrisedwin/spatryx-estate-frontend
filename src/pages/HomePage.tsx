import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ClipboardCheck,
  Handshake,
  KeyRound,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ListingCard } from '../components/ListingCard';
import { ServiceCard } from '../components/ServiceCard';
import { Alert, SectionHeading, SkeletonCards, TextLink } from '../components/ui';
import { errorMessage, request } from '../lib/api';
import type { HomeFeed, Service } from '../lib/types';

const TRUST_POINTS = [
  {
    icon: BadgeCheck,
    title: 'Verified partners',
    description: 'Book vetted property professionals with clear service scopes.',
  },
  {
    icon: ShieldCheck,
    title: 'Protected payments',
    description: 'Pay securely and track each service request from start to finish.',
  },
  {
    icon: MapPin,
    title: 'Nationwide coverage',
    description: 'Request inspections and property support across Nigeria.',
  },
];

const STEPS = [
  {
    icon: Building2,
    number: '01',
    title: 'Choose a service',
    description: 'Compare property verification, inspection, and documentation services.',
  },
  {
    icon: ClipboardCheck,
    number: '02',
    title: 'Share the details',
    description: 'Tell us the property address, preferred date, and what you need.',
  },
  {
    icon: Handshake,
    number: '03',
    title: 'Pay and track',
    description: 'Pay securely, follow progress, and receive your report in your account.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [home, setHome] = useState<HomeFeed | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;

    Promise.allSettled([request<HomeFeed>({ url: '/home' }), request<Service[]>({ url: '/services' })])
      .then(([homeResult, serviceResult]) => {
        if (!active) return;
        const errors: string[] = [];
        if (homeResult.status === 'fulfilled') {
          setHome(homeResult.value.data);
        } else {
          errors.push(errorMessage(homeResult.reason));
        }
        if (serviceResult.status === 'fulfilled') {
          setServices(serviceResult.value.data);
        } else {
          errors.push(errorMessage(serviceResult.reason));
        }
        setError(errors.length > 0 ? [...new Set(errors)].join(' ') : null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/services?q=${encodeURIComponent(trimmed)}` : '/services');
  };

  const featuredListings = home
    ? home.featured.length > 0
      ? home.featured
      : home.newListings
    : [];

  return (
    <>
      <section className="hero">
        <div className="hero-orb hero-orb-one" aria-hidden="true" />
        <div className="hero-orb hero-orb-two" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow light">
              <Sparkles size={15} aria-hidden="true" />
              Property confidence, built in
            </span>
            <h1>
              Find a place.
              <span> Book services you can trust.</span>
            </h1>
            <p>
              Spatryx connects property seekers with verified professionals for inspections,
              verification, documentation, and more — with secure payments every step of the way.
            </p>

            <form className="hero-search" onSubmit={submitSearch}>
              <Search size={20} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search property services, e.g. inspection"
                aria-label="Search property services"
              />
              <button className="button primary" type="submit">
                Search
              </button>
            </form>

            <div className="hero-links">
              <Link className="button light" to="/services">
                Explore services
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="hero-text-link" to="/register">
                Create a free account
              </Link>
            </div>

            <div className="hero-stats">
              <div>
                <strong>Verified</strong>
                <span>service partners</span>
              </div>
              <div>
                <strong>Secure</strong>
                <span>payment checkout</span>
              </div>
              <div>
                <strong>Tracked</strong>
                <span>service requests</span>
              </div>
            </div>
          </div>

          <div className="hero-panel">
            <div className="hero-panel-top">
              <span className="pill light">Featured service</span>
              <KeyRound size={22} aria-hidden="true" />
            </div>
            <h2>Property verification</h2>
            <p>
              Confirm ownership, inspect the property, and get a clear report before you commit.
            </p>
            <div className="hero-panel-list">
              <span>
                <BadgeCheck size={17} aria-hidden="true" />
                Verified professionals
              </span>
              <span>
                <ShieldCheck size={17} aria-hidden="true" />
                Escrow-protected payment
              </span>
              <span>
                <ClipboardCheck size={17} aria-hidden="true" />
                Report delivered online
              </span>
            </div>
            <Link className="button white full" to="/services">
              Browse all services
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <div className="container trust-grid">
          {TRUST_POINTS.map((point) => {
            const Icon = point.icon;
            return (
              <div className="trust-item" key={point.title}>
                <span className="trust-icon">
                  <Icon size={21} aria-hidden="true" />
                </span>
                <div>
                  <strong>{point.title}</strong>
                  <p>{point.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading
            eyebrow="Property services"
            title="The support you need, right when you need it"
            description="From the first inspection to the final document, book a service that fits your property journey."
            action={<TextLink to="/services">View all services</TextLink>}
          />

          {error ? <Alert>{error}</Alert> : null}
          {loading ? (
            <SkeletonCards count={3} />
          ) : services.length > 0 ? (
            <div className="grid cards-grid">
              {services.slice(0, 6).map((service, index) => (
                <ServiceCard key={service.id} service={service} index={index} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h3>Services are being prepared</h3>
              <p>Please check back shortly or contact support for help with a property service.</p>
            </div>
          )}
        </div>
      </section>

      {featuredListings.length > 0 ? (
        <section className="section section-tinted">
          <div className="container">
            <SectionHeading
              eyebrow="Fresh on Spatryx"
              title="Properties worth a closer look"
              description="Explore recently published homes and land from agents on the platform."
            />
            <div className="grid listings-grid">
              {featuredListings.slice(0, 3).map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="container">
          <SectionHeading
            eyebrow="How it works"
            title="Simple from request to report"
            description="No guesswork. Clear steps, secure payment, and a record of everything in your account."
          />
          <div className="steps-grid">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div className="step-card" key={step.number}>
                  <span className="step-number">{step.number}</span>
                  <span className="step-icon">
                    <Icon size={24} aria-hidden="true" />
                  </span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="cta-section">
        <div className="container cta-panel">
          <div>
            <span className="eyebrow">Ready when you are</span>
            <h2>Make your next property move with confidence.</h2>
            <p>Create an account to book a service, pay securely, and track progress in one place.</p>
          </div>
          <div className="cta-actions">
            <Link className="button white" to="/services">
              Find a service
            </Link>
            <Link className="button outline-light" to="/register">
              Create account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
