import {
  fallbackShareMetadata,
  listingShareMetadata,
  renderMetadataHtml,
  resolveOrigin,
  serviceShareMetadata,
  staticShareMetadata,
  type ShareListingData,
  type ShareMetadata,
  type ShareServiceData,
} from './shareMetadata.js';

export interface ShareHandlerOptions {
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}

type MetadataSource = 'static' | 'service' | 'listing' | 'fallback';

const NON_PAGE_PATH = /\.[a-z0-9]{2,6}$/i;

function shouldBypass(request: Request): boolean {
  const pathname = new URL(request.url).pathname;
  if (request.method !== 'GET' && request.method !== 'HEAD') return true;
  if (request.headers.get('x-spatryx-metadata-pass')) return true;
  if (pathname === '/index.html') return true;
  if (pathname.startsWith('/assets/') || pathname.startsWith('/_vercel/') || pathname.startsWith('/api/') || pathname.startsWith('/admin/')) {
    return true;
  }
  return NON_PAGE_PATH.test(pathname);
}

function normalizeApiBase(value: string | undefined, origin: string): string {
  const candidate = (value ?? '').trim().replace(/\/+$/, '');
  if (candidate) {
    return /^https?:\/\//i.test(candidate) ? candidate : '';
  }
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ? 'http://localhost:4001' : '';
}

async function fetchPublicJson<T>(url: string, fetchImpl: typeof fetch): Promise<T | null> {
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { success?: boolean; data?: T } | T;
    if (payload && typeof payload === 'object' && 'data' in payload) {
      return (payload as { data?: T }).data ?? null;
    }
    return payload as T;
  } catch {
    return null;
  }
}

async function resolveMetadata(
  pathname: string,
  origin: string,
  apiBase: string,
  fetchImpl: typeof fetch,
): Promise<{ metadata: ShareMetadata; source: MetadataSource }> {
  const staticMeta = staticShareMetadata(pathname, origin);
  if (staticMeta) return { metadata: staticMeta, source: 'static' };

  const serviceMatch = /^\/services\/([^/]+)$/.exec(pathname);
  if (serviceMatch) {
    const slug = decodeURIComponent(serviceMatch[1]);
    const service = apiBase
      ? await fetchPublicJson<ShareServiceData>(
          `${apiBase}/services/${encodeURIComponent(slug)}`,
          fetchImpl,
        )
      : null;
    if (service && typeof service === 'object') {
      return { metadata: serviceShareMetadata(service, slug, origin), source: 'service' };
    }
    return { metadata: fallbackShareMetadata(pathname, origin), source: 'fallback' };
  }

  const listingMatch = /^\/(?:listings|properties)\/([^/]+)$/.exec(pathname);
  if (listingMatch) {
    const slug = decodeURIComponent(listingMatch[1]);
    let listing = apiBase
      ? await fetchPublicJson<ShareListingData>(
          `${apiBase}/listings/${encodeURIComponent(slug)}`,
          fetchImpl,
        )
      : null;

    if (!listing && apiBase) {
      const home = await fetchPublicJson<{
        featured?: ShareListingData[];
        newListings?: ShareListingData[];
      }>(`${apiBase}/home`, fetchImpl);
      const candidates = [...(home?.featured ?? []), ...(home?.newListings ?? [])];
      listing =
        candidates.find(
          (item) => item && typeof item === 'object' && 'slug' in item && item.slug === slug,
        ) ?? null;
    }

    if (listing && typeof listing === 'object') {
      return {
        metadata: listingShareMetadata(listing, pathname, origin),
        source: 'listing',
      };
    }
    return { metadata: fallbackShareMetadata(pathname, origin), source: 'fallback' };
  }

  return { metadata: fallbackShareMetadata(pathname, origin), source: 'fallback' };
}

export async function handleShareRequest(
  request: Request,
  options: ShareHandlerOptions = {},
): Promise<Response> {
  if (shouldBypass(request)) {
    return options.fetchImpl ? options.fetchImpl(request) : fetch(request);
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const runtimeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const env = options.env ?? runtimeEnv?.env ?? {};
  const url = new URL(request.url);
  const origin = resolveOrigin(url.toString(), request.headers, env);
  const apiBase = normalizeApiBase(env.VITE_API_BASE_URL || env.API_BASE_URL, origin);

  const baseRequest = new Request(new URL('/index.html', url.origin), {
    method: 'GET',
    headers: { 'x-spatryx-metadata-pass': '1' },
  });
  const baseResponse = await fetchImpl(baseRequest);
  if (!baseResponse.ok) {
    return fetchImpl(request);
  }

  const baseHtml = await baseResponse.text();
  const { metadata, source } = await resolveMetadata(url.pathname, origin, apiBase, fetchImpl);
  const html = renderMetadataHtml(metadata, baseHtml);

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
    'x-spatryx-share-metadata': source,
  });

  return new Response(request.method === 'HEAD' ? null : html, {
    status: baseResponse.status,
    headers,
  });
}
