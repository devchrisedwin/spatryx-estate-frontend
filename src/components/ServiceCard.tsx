import { ArrowUpRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatServicePrice } from '../lib/format';
import type { Service } from '../lib/types';

const iconFallbacks = [ShieldCheck, CheckCircle2, ArrowUpRight];

export function ServiceCard({ service, index = 0 }: { service: Service; index?: number }) {
  const FallbackIcon = iconFallbacks[index % iconFallbacks.length];

  return (
    <Link className="service-card" to={`/services/${service.slug}`}>
      <div className="service-card-top">
        <span className="service-icon">
          {service.iconUrl ? (
            <img src={service.iconUrl} alt="" loading="lazy" />
          ) : (
            <FallbackIcon size={24} aria-hidden="true" />
          )}
        </span>
        {service.category ? <span className="pill soft">{service.category.name}</span> : null}
      </div>
      <h3>{service.name}</h3>
      <p>{service.summary ?? 'A trusted property service delivered by verified Spatryx professionals.'}</p>
      <div className="service-card-footer">
        <span className="price">{formatServicePrice(service.basePriceKobo, service.currency, service.unit)}</span>
        <span className="card-arrow" aria-hidden="true">
          <ArrowUpRight size={18} />
        </span>
      </div>
    </Link>
  );
}
