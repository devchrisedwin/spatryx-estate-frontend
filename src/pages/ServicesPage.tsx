import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ServiceCard } from '../components/ServiceCard';
import { Alert, EmptyState, SkeletonCards } from '../components/ui';
import { errorMessage, request } from '../lib/api';
import type { Service } from '../lib/types';

type SortOption = 'recommended' | 'price-asc' | 'price-desc' | 'name';

export function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<SortOption>('recommended');
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    request<Service[]>({ url: '/services' })
      .then((result) => {
        if (active) setServices(result.data);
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

  const categories = useMemo(() => {
    const values = new Map<string, string>();
    for (const service of services) {
      if (service.category) {
        values.set(service.category.slug, service.category.name);
      }
    }
    return [...values.entries()];
  }, [services]);

  const visibleServices = useMemo(() => {
    const needle = activeQuery.trim().toLowerCase();
    const filtered = services.filter((service) => {
      const matchesCategory = category === 'all' || service.category?.slug === category;
      const haystack = [service.name, service.summary, service.description, service.category?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return matchesCategory && (!needle || haystack.includes(needle));
    });

    return [...filtered].sort((a, b) => {
      if (sort === 'price-asc') return Number(a.basePriceKobo) - Number(b.basePriceKobo);
      if (sort === 'price-desc') return Number(b.basePriceKobo) - Number(a.basePriceKobo);
      if (sort === 'name') return a.name.localeCompare(b.name);
      return 0;
    });
  }, [activeQuery, category, services, sort]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    setActiveQuery(trimmed);
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else {
      setSearchParams({});
    }
  };

  const resetFilters = () => {
    setQuery('');
    setActiveQuery('');
    setCategory('all');
    setSort('recommended');
    setSearchParams({});
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow light">Property services</span>
          <h1>Everything you need to move with confidence</h1>
          <p>
            Browse verified property services, compare what is included, and book the right
            professional for your next step.
          </p>
          <form className="hero-search compact" onSubmit={submitSearch}>
            <Search size={20} aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by service name or category"
              aria-label="Search property services"
            />
            <button className="button primary" type="submit">
              Search
            </button>
          </form>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="filter-bar">
            <div className="filter-categories" aria-label="Filter by category">
              <button
                type="button"
                className={category === 'all' ? 'chip active' : 'chip'}
                onClick={() => setCategory('all')}
              >
                All services
              </button>
              {categories.map(([slug, name]) => (
                <button
                  type="button"
                  className={category === slug ? 'chip active' : 'chip'}
                  key={slug}
                  onClick={() => setCategory(slug)}
                >
                  {name}
                </button>
              ))}
            </div>
            <label className="sort-control">
              <SlidersHorizontal size={17} aria-hidden="true" />
              <span className="sr-only">Sort services</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)}>
                <option value="recommended">Recommended</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </label>
          </div>

          {error ? <Alert>{error}</Alert> : null}

          <div className="results-line">
            <span>
              {loading ? 'Loading services...' : `${visibleServices.length} service${visibleServices.length === 1 ? '' : 's'}`}
              {activeQuery ? ` for “${activeQuery}”` : ''}
            </span>
            {(activeQuery || category !== 'all' || sort !== 'recommended') && !loading ? (
              <button className="clear-link" type="button" onClick={resetFilters}>
                <X size={15} aria-hidden="true" />
                Clear filters
              </button>
            ) : null}
          </div>

          {loading ? (
            <SkeletonCards count={6} />
          ) : visibleServices.length > 0 ? (
            <div className="grid cards-grid">
              {visibleServices.map((service, index) => (
                <ServiceCard key={service.id} service={service} index={index} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No services match those filters"
              description="Try a different search term or clear the filters to see everything available."
              action={
                <button className="button secondary" type="button" onClick={resetFilters}>
                  Reset filters
                </button>
              }
            />
          )}
        </div>
      </section>
    </>
  );
}
