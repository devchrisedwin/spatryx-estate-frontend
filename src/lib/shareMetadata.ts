export const SITE_NAME = 'Spatryx';
export const DEFAULT_TITLE = 'Spatryx | Homes and Property Services';
export const DEFAULT_DESCRIPTION =
  'Spatryx helps you find homes and book trusted property verification, inspection, and documentation services.';
export const DEFAULT_IMAGE_PATH = '/spatryx-logo.png';

export type ShareType = 'website' | 'article' | 'product';

export interface ShareMetadata {
  title: string;
  description: string;
  url: string;
  image: string;
  imageAlt: string;
  type: ShareType;
  siteName: string;
  noIndex?: boolean;
}

export interface ShareServiceData {
  name?: unknown;
  summary?: unknown;
  description?: unknown;
  iconUrl?: unknown;
}

export interface SharePhoto {
  url?: unknown;
  isCover?: unknown;
}

export interface ShareListingData {
  title?: unknown;
  description?: unknown;
  listingType?: unknown;
  priceKobo?: unknown;
  state?: { name?: unknown } | null;
  lga?: { name?: unknown } | null;
  photos?: SharePhoto[] | null;
}

export function resolveOrigin(
  requestUrl: string,
  headers?: Headers,
  env?: Record<string, string | undefined>,
): string {
  const configured = env?.VITE_PUBLIC_SITE_URL || env?.PUBLIC_SITE_URL || env?.SITE_URL;
  if (configured && /^https:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }

  const parsed = new URL(requestUrl);
  const forwardedHost = headers?.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || parsed.host;
  const forwardedProto = headers?.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const scheme = isLocal && (forwardedProto === 'http' || parsed.protocol === 'http:') ? 'http' : 'https';
  return `${scheme}://${host}`;
}

function isLocalOrigin(origin: string): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

export function toAbsoluteImageUrl(candidate: unknown, origin: string): string | null {
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed || /^(data:|blob:|javascript:)/i.test(trimmed)) return null;

  let url: URL;
  try {
    url = new URL(trimmed, origin);
  } catch {
    return null;
  }

  const allowedHttp = isLocalOrigin(origin) && url.protocol === 'http:';
  if (url.protocol !== 'https:' && !allowedHttp) return null;
  if (/\.(pdf|html?|svg|txt|json)(\?.*)?$/i.test(url.pathname)) return null;

  const localHost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i.test(url.hostname);
  const privateIp = /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./.test(url.hostname);
  if ((localHost || privateIp) && !isLocalOrigin(origin) && url.origin !== origin) return null;

  return url.toString();
}

export function defaultImageUrl(origin: string): string {
  return `${origin}${DEFAULT_IMAGE_PATH}`;
}

export function canonicalUrl(origin: string, pathname: string): string {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return `${origin}${normalized}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;');
}

function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function shortDescription(value: unknown, maxLength = 160): string {
  const text = cleanText(value);
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}...`;
}

function textOr(value: unknown, fallback: string): string {
  const text = cleanText(value);
  return text || fallback;
}

function formatPriceKobo(value: unknown): string {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return '';
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      maximumFractionDigits: 0,
    }).format(amount / 100);
  } catch {
    return `NGN ${Math.round(amount / 100).toLocaleString('en-NG')}`;
  }
}

function listingTypeLabel(value: unknown): string {
  const labels: Record<string, string> = {
    SALE: 'For sale',
    RENT: 'For rent',
    SHORTLET: 'Shortlet',
    LAND: 'Land',
  };
  if (typeof value !== 'string') return '';
  return labels[value] ?? cleanText(value);
}

const STATIC_ROUTES: Record<string, { title: string; description: string; type: ShareType; noIndex?: boolean }> = {
  '/': {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    type: 'website',
  },
  '/services': {
    title: 'Property Services | Spatryx',
    description:
      'Browse verified property verification, inspection, and documentation services on Spatryx. Compare scopes, check prices, and book trusted professionals.',
    type: 'website',
  },
  '/help': {
    title: 'Help Center | Spatryx',
    description: 'Find answers about booking Spatryx property services, payments, verification, and managing your account.',
    type: 'website',
  },
  '/privacy': {
    title: 'Privacy Policy | Spatryx',
    description: 'Read how Spatryx collects, uses, and protects your information.',
    type: 'website',
  },
  '/terms': {
    title: 'Terms of Service | Spatryx',
    description: 'Read the terms and conditions for using Spatryx property services and the marketplace.',
    type: 'website',
  },
  '/login': {
    title: 'Sign in | Spatryx',
    description: 'Sign in to your Spatryx account to manage service requests and payments.',
    type: 'website',
    noIndex: true,
  },
  '/register': {
    title: 'Create an account | Spatryx',
    description: 'Create a free Spatryx account to book trusted property services.',
    type: 'website',
    noIndex: true,
  },
  '/verify-otp': {
    title: 'Verify your email | Spatryx',
    description: 'Verify your email address to secure your Spatryx account.',
    type: 'website',
    noIndex: true,
  },
  '/payment/return': {
    title: 'Payment update | Spatryx',
    description: 'Check the status of your Spatryx service payment.',
    type: 'website',
    noIndex: true,
  },
  '/account/requests': {
    title: 'My service requests | Spatryx',
    description: 'Track your Spatryx property service requests and payments.',
    type: 'website',
    noIndex: true,
  },
};

export function staticShareMetadata(pathname: string, origin: string): ShareMetadata | null {
  const route = STATIC_ROUTES[pathname];
  if (!route) return null;
  return {
    title: route.title,
    description: route.description,
    url: canonicalUrl(origin, pathname),
    image: defaultImageUrl(origin),
    imageAlt: 'Spatryx',
    type: route.type,
    siteName: SITE_NAME,
    ...(route.noIndex ? { noIndex: true } : {}),
  };
}

export function fallbackShareMetadata(pathname: string, origin: string): ShareMetadata {
  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: canonicalUrl(origin, pathname),
    image: defaultImageUrl(origin),
    imageAlt: 'Spatryx',
    type: 'website',
    siteName: SITE_NAME,
    noIndex: true,
  };
}

export function serviceShareMetadata(
  service: ShareServiceData,
  slug: string,
  origin: string,
): ShareMetadata {
  const name = textOr(service.name, 'Property service');
  const description = shortDescription(
    service.summary || service.description,
    160,
  ) || 'Book this verified property service with Spatryx and track your request securely.';
  const image = toAbsoluteImageUrl(service.iconUrl, origin) ?? defaultImageUrl(origin);
  return {
    title: `${name} | Spatryx Property Services`,
    description,
    url: canonicalUrl(origin, `/services/${slug}`),
    image,
    imageAlt: name,
    type: 'website',
    siteName: SITE_NAME,
  };
}

export function listingShareMetadata(
  listing: ShareListingData,
  pathname: string,
  origin: string,
): ShareMetadata {
  const title = textOr(listing.title, 'Property listing');
  const location = [listing.lga?.name, listing.state?.name].map(cleanText).filter(Boolean).join(', ');
  const details = [
    listingTypeLabel(listing.listingType),
    location,
    formatPriceKobo(listing.priceKobo),
  ].filter(Boolean);
  const detailLine = details.join(' - ');
  const description = shortDescription(
    [detailLine, cleanText(listing.description)].filter(Boolean).join('. '),
    160,
  ) || 'Explore verified property listings and trusted property services on Spatryx.';

  const photos = Array.isArray(listing.photos) ? listing.photos : [];
  const cover = photos.find((photo) => photo.isCover === true) ?? photos[0];
  const image = toAbsoluteImageUrl(cover?.url, origin) ?? defaultImageUrl(origin);

  return {
    title: `${title} | Spatryx`,
    description,
    url: canonicalUrl(origin, pathname),
    image,
    imageAlt: title,
    type: 'website',
    siteName: SITE_NAME,
  };
}

const EXISTING_TAG_PATTERNS = [
  /<title\b[^>]*>[\s\S]*?<\/title>/gi,
  /<meta\b[^>]*\b(?:name|property)\s*=\s*["'](?:description|og:[^"']+|twitter:[^"']+|robots)["'][^>]*\/?>/gi,
  /<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*\/?>/gi,
];

export function renderMetadataHtml(metadata: ShareMetadata, html: string): string {
  let cleaned = html;
  for (const pattern of EXISTING_TAG_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }

  const tag = (name: string, content: string) =>
    `<meta ${name} content="${escapeHtml(content)}" />`;

  const tags = [
    `<title>${escapeHtml(metadata.title)}</title>`,
    tag('name="description"', metadata.description),
    `<link rel="canonical" href="${escapeHtml(metadata.url)}" />`,
    tag('property="og:type"', metadata.type),
    tag('property="og:site_name"', metadata.siteName),
    tag('property="og:title"', metadata.title),
    tag('property="og:description"', metadata.description),
    tag('property="og:url"', metadata.url),
    tag('property="og:image"', metadata.image),
    tag('property="og:image:secure_url"', metadata.image),
    tag('property="og:image:alt"', metadata.imageAlt),
    tag('name="twitter:card"', 'summary_large_image'),
    tag('name="twitter:title"', metadata.title),
    tag('name="twitter:description"', metadata.description),
    tag('name="twitter:image"', metadata.image),
    tag('name="twitter:image:alt"', metadata.imageAlt),
  ];
  if (metadata.noIndex) {
    tags.push(tag('name="robots"', 'noindex, nofollow'));
  }

  const block = `    ${tags.join('\n    ')}\n  `;
  if (/<\/head>/i.test(cleaned)) {
    return cleaned.replace(/<\/head>/i, `${block}</head>`);
  }
  if (/<head[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<head[^>]*>/i, (match) => `${match}\n  ${block}`);
  }
  return cleaned.replace(/<html[^>]*>/i, (match) => `${match}\n<head>\n  ${block}</head>`);
}
