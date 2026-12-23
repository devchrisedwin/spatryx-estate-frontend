import { Bath, BedDouble, Home, MapPin, MoveUpRight } from 'lucide-react';
import { formatMoney, listingTypeLabel } from '../lib/format';
import type { ListingCard as ListingCardType } from '../lib/types';

export function ListingCard({ listing }: { listing: ListingCardType }) {
  const cover = listing.photos[0]?.url;
  const location = [listing.lga?.name, listing.state?.name].filter(Boolean).join(', ');
  const agentName =
    listing.agent?.displayName ||
    [listing.agent?.firstName, listing.agent?.lastName].filter(Boolean).join(' ') ||
    'Verified agent';

  return (
    <article className="listing-card">
      <div className="listing-media">
        {cover ? (
          <img src={cover} alt="" loading="lazy" />
        ) : (
          <span className="listing-placeholder">
            <Home size={34} aria-hidden="true" />
          </span>
        )}
        <span className="listing-type">{listingTypeLabel(listing.listingType)}</span>
        {listing.isFeatured ? <span className="listing-featured">Featured</span> : null}
      </div>
      <div className="listing-body">
        <h3>{listing.title}</h3>
        {location ? (
          <span className="listing-location">
            <MapPin size={15} aria-hidden="true" />
            {location}
          </span>
        ) : null}
        <div className="listing-meta">
          {listing.bedrooms ? (
            <span>
              <BedDouble size={16} aria-hidden="true" />
              {listing.bedrooms} beds
            </span>
          ) : null}
          {listing.bathrooms ? (
            <span>
              <Bath size={16} aria-hidden="true" />
              {listing.bathrooms} baths
            </span>
          ) : null}
          {listing.sizeSqm ? <span>{Number(listing.sizeSqm).toLocaleString()} sqm</span> : null}
        </div>
        <div className="listing-footer">
          <strong>{formatMoney(listing.priceKobo)}</strong>
          <span className="listing-agent">
            <MoveUpRight size={16} aria-hidden="true" />
            {agentName}
          </span>
        </div>
      </div>
    </article>
  );
}
