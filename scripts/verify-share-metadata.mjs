import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import path from 'node:path';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.endsWith('.ts') && specifier.startsWith('.')) {
      if (specifier.endsWith('.js')) {
        const tsSpecifier = specifier.replace(/\.js$/, '.ts');
        if (existsSync(fileURLToPath(new URL(tsSpecifier, context.parentURL)))) {
          return nextResolve(tsSpecifier, context);
        }
      } else if (!path.extname(specifier)) {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { handleShareRequest } = await import('../src/lib/shareMiddleware.ts');
const { toAbsoluteImageUrl } = await import('../src/lib/shareMetadata.ts');

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const baseHtml = await readFile(path.join(root, 'dist', 'index.html'), 'utf8');

const API = 'https://api.spatryx.com';
const ORIGIN = 'https://spatryx.com';
const LOGO = `${ORIGIN}/spatryx-logo.png`;
const COVER = 'https://cdn.spatryx.com/listings/modern-3-bedroom/cover.jpg';

const fixtures = {
  [`${API}/services/property-verification`]: {
    name: 'Property verification',
    summary: 'Confirm ownership, inspect the property, and get a clear report before you commit.',
    iconUrl: 'https://cdn.spatryx.com/services/verification.png',
  },
  [`${API}/services/document-review`]: {
    name: 'Document review',
    summary: 'Expert review of your property documents.',
    iconUrl: null,
  },
  [`${API}/listings/modern-3-bedroom`]: {
    title: 'Modern 3-bedroom apartment in Lekki',
    description: 'Bright apartment with a private balcony and 24-hour power.',
    listingType: 'SALE',
    priceKobo: '8500000000',
    state: { name: 'Lagos' },
    lga: { name: 'Eti-Osa' },
    agent: { email: 'private@agent.example', phone: '+2348012345678' },
    photos: [
      { url: 'https://cdn.spatryx.com/listings/modern-3-bedroom/2.jpg', isCover: false },
      { url: COVER, isCover: true },
    ],
  },
  [`${API}/listings/no-photo-listing`]: {
    title: 'Affordable land plot in Ibadan',
    description: 'Cleared plot in a growing neighbourhood.',
    listingType: 'LAND',
    priceKobo: '1200000000',
    state: { name: 'Oyo' },
    lga: { name: 'Akinyele' },
    photos: [],
  },
  [`${API}/home`]: {
    featured: [
      {
        slug: 'home-listing-slug',
        title: 'Featured family home',
        listingType: 'RENT',
        priceKobo: '240000000',
        state: { name: 'Lagos' },
        lga: { name: 'Ikeja' },
        photos: [{ url: 'https://cdn.spatryx.com/listings/featured.jpg', isCover: true }],
      },
    ],
    newListings: [],
  },
};

const mockFetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const path = new URL(url).pathname;

  if (path === '/index.html' || path === '/') {
    if (typeof input !== 'string' && input.headers?.get('x-spatryx-metadata-pass') !== '1') {
      return new Response('unexpected recursion', { status: 500 });
    }
    return new Response(baseHtml, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }

  if (url in fixtures) {
    return new Response(JSON.stringify({ success: true, message: 'OK', data: fixtures[url] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ success: false, message: 'Not found' }), {
    status: 404,
    headers: { 'content-type': 'application/json' },
  });
};

const env = { VITE_API_BASE_URL: API, PUBLIC_SITE_URL: ORIGIN };

function crawlerRequest(pathname, method = 'GET') {
  return new Request(`${ORIGIN}${pathname}`, {
    method,
    headers: {
      'user-agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'x-forwarded-host': 'spatryx.com',
      'x-forwarded-proto': 'https',
    },
  });
}

function tagValues(html, attribute, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`<meta\\s+${attribute}="${escaped}"\\s+content="([^"]*)"\\s*/>`, 'gi');
  return [...html.matchAll(regex)].map((match) => match[1]);
}

function one(html, attribute, key) {
  const values = tagValues(html, attribute, key);
  assert.equal(values.length, 1, `Expected exactly one ${attribute}=${key}, found ${values.length}`);
  return values[0];
}

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function getTitle(html) {
  const matches = [...html.matchAll(/<title>([^<]*)<\/title>/gi)];
  assert.equal(matches.length, 1, 'Expected exactly one <title>');
  return decodeEntities(matches[0][1]);
}

function getCanonical(html) {
  const matches = [...html.matchAll(/<link\s+rel="canonical"\s+href="([^"]*)"\s*\/>/gi)];
  assert.equal(matches.length, 1, 'Expected exactly one canonical link');
  return matches[0][1];
}

function assertCommon(html, { title, description, image, url, type = 'website' }) {
  assert.equal(getTitle(html), title);
  assert.equal(decodeEntities(one(html, 'name', 'description')), description);
  assert.equal(getCanonical(html), url);
  assert.equal(one(html, 'property', 'og:title'), title.replace(/"/g, '&quot;').replace(/&/g, '&amp;'));
  assert.equal(one(html, 'property', 'og:url'), url);
  assert.equal(one(html, 'property', 'og:image'), image);
  assert.equal(one(html, 'property', 'og:image:secure_url'), image);
  assert.equal(one(html, 'property', 'og:type'), type);
  assert.equal(one(html, 'property', 'og:site_name'), 'Spatryx');
  assert.equal(one(html, 'name', 'twitter:card'), 'summary_large_image');
  assert.equal(one(html, 'name', 'twitter:title'), one(html, 'property', 'og:title'));
  assert.equal(one(html, 'name', 'twitter:image'), image);
  assert.match(one(html, 'property', 'og:image'), /^https:\/\//);
  assert.match(getCanonical(html), /^https:\/\//);
}

const cases = [];
async function check(name, fn) {
  await fn();
  cases.push(name);
  console.log(`PASS  ${name}`);
}

await check('homepage has absolute Open Graph and Twitter metadata with the official logo', async () => {
  const response = await handleShareRequest(crawlerRequest('/'), { fetchImpl: mockFetch, env });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /text\/html/);
  const html = await response.text();
  assertCommon(html, {
    title: 'Spatryx | Homes and Property Services',
    description: 'Spatryx helps you find homes and book trusted property verification, inspection, and documentation services.',
    image: LOGO,
    url: `${ORIGIN}/`,
  });
  assert.equal(response.headers.get('x-spatryx-share-metadata'), 'static');
  assert.match(html, /<script type="module"/, 'React app bundle must remain intact');
  assert.equal(tagValues(html, 'name', 'description').length, 1, 'No duplicate descriptions');
  assert.equal(tagValues(html, 'property', 'og:image').length, 1, 'No duplicate og:image');
});

await check('property details page uses the actual cover photo and public details only', async () => {
  const response = await handleShareRequest(crawlerRequest('/listings/modern-3-bedroom'), {
    fetchImpl: mockFetch,
    env,
  });
  const html = await response.text();
  assertCommon(html, {
    title: 'Modern 3-bedroom apartment in Lekki | Spatryx',
    description: 'For sale - Eti-Osa, Lagos - ₦85,000,000. Bright apartment with a private balcony and 24-hour power.',
    image: COVER,
    url: `${ORIGIN}/listings/modern-3-bedroom`,
  });
  assert.equal(response.headers.get('x-spatryx-share-metadata'), 'listing');
  assert.ok(!html.includes('private@agent.example'), 'No agent email in public metadata');
  assert.ok(!html.includes('+2348012345678'), 'No agent phone in public metadata');
});

await check('property without an uploaded image falls back to the official SPATRYX logo', async () => {
  const response = await handleShareRequest(crawlerRequest('/listings/no-photo-listing'), {
    fetchImpl: mockFetch,
    env,
  });
  const html = await response.text();
  assertCommon(html, {
    title: 'Affordable land plot in Ibadan | Spatryx',
    description: 'Land - Akinyele, Oyo - ₦12,000,000. Cleared plot in a growing neighbourhood.',
    image: LOGO,
    url: `${ORIGIN}/listings/no-photo-listing`,
  });
});

await check('property slug found in the public home feed resolves without a dedicated endpoint', async () => {
  const response = await handleShareRequest(crawlerRequest('/properties/home-listing-slug'), {
    fetchImpl: mockFetch,
    env,
  });
  const html = await response.text();
  assertCommon(html, {
    title: 'Featured family home | Spatryx',
    description: 'For rent - Ikeja, Lagos - ₦2,400,000',
    image: 'https://cdn.spatryx.com/listings/featured.jpg',
    url: `${ORIGIN}/properties/home-listing-slug`,
  });
});

await check('service page uses the service image and metadata', async () => {
  const response = await handleShareRequest(crawlerRequest('/services/property-verification'), {
    fetchImpl: mockFetch,
    env,
  });
  const html = await response.text();
  assertCommon(html, {
    title: 'Property verification | Spatryx Property Services',
    description: 'Confirm ownership, inspect the property, and get a clear report before you commit.',
    image: 'https://cdn.spatryx.com/services/verification.png',
    url: `${ORIGIN}/services/property-verification`,
  });
  assert.equal(response.headers.get('x-spatryx-share-metadata'), 'service');
});

await check('service without an icon falls back to the official SPATRYX logo', async () => {
  const response = await handleShareRequest(crawlerRequest('/services/document-review'), {
    fetchImpl: mockFetch,
    env,
  });
  const html = await response.text();
  assertCommon(html, {
    title: 'Document review | Spatryx Property Services',
    description: 'Expert review of your property documents.',
    image: LOGO,
    url: `${ORIGIN}/services/document-review`,
  });
});

await check('other public pages have route-specific branding', async () => {
  const expected = [
    ['/services', 'Property Services | Spatryx'],
    ['/help', 'Help Center | Spatryx'],
    ['/privacy', 'Privacy Policy | Spatryx'],
    ['/terms', 'Terms of Service | Spatryx'],
  ];
  for (const [route, title] of expected) {
    const response = await handleShareRequest(crawlerRequest(route), { fetchImpl: mockFetch, env });
    const html = await response.text();
    assert.equal(getTitle(html), title);
    assert.equal(one(html, 'property', 'og:image'), LOGO);
    assert.equal(getCanonical(html), `${ORIGIN}${route}`);
    assert.equal(one(html, 'name', 'twitter:card'), 'summary_large_image');
  }
});

await check('account and authentication pages are marked noindex', async () => {
  for (const route of ['/login', '/register', '/verify-otp', '/payment/return', '/account/requests']) {
    const response = await handleShareRequest(crawlerRequest(route), { fetchImpl: mockFetch, env });
    const html = await response.text();
    assert.equal(one(html, 'name', 'robots'), 'noindex, nofollow', route);
    assert.equal(one(html, 'property', 'og:image'), LOGO, route);
  }
});

await check('invalid image URLs are rejected in favour of the official logo', () => {
  assert.equal(toAbsoluteImageUrl('http://cdn.spatryx.com/a.jpg', ORIGIN), null);
  assert.equal(toAbsoluteImageUrl('javascript:alert(1)', ORIGIN), null);
  assert.equal(toAbsoluteImageUrl('https://127.0.0.1/private.jpg', ORIGIN), null);
  assert.equal(toAbsoluteImageUrl('https://10.0.0.5/private.jpg', ORIGIN), null);
  assert.equal(toAbsoluteImageUrl('https://cdn.spatryx.com/doc.pdf', ORIGIN), null);
  assert.equal(toAbsoluteImageUrl('/uploads/photo.jpg', ORIGIN), `${ORIGIN}/uploads/photo.jpg`);
  assert.equal(toAbsoluteImageUrl('https://cdn.spatryx.com/a.jpg', ORIGIN), 'https://cdn.spatryx.com/a.jpg');
});

await check('HEAD requests and static assets pass through correctly', async () => {
  const head = await handleShareRequest(crawlerRequest('/services', 'HEAD'), {
    fetchImpl: mockFetch,
    env,
  });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('x-spatryx-share-metadata'), 'static');

  const asset = await handleShareRequest(crawlerRequest('/spatryx-logo.png'), {
    fetchImpl: mockFetch,
    env,
  });
  assert.ok(!(asset.headers.get('x-spatryx-share-metadata')));
});

await check('escaping prevents malformed HTML in dynamic metadata', async () => {
  const escaped = await handleShareRequest(crawlerRequest('/services/property-verification'), {
    env,
    fetchImpl: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      if (new URL(url).pathname === '/index.html') {
        return new Response(baseHtml, { status: 200 });
      }
      return new Response(
        JSON.stringify({
          data: {
            name: 'Safe "Quoted" & <b>Service</b>',
            summary: 'Inspection & "verification" for your home.',
            iconUrl: null,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });
  const html = await escaped.text();
  assert.ok(html.includes('Safe &quot;Quoted&quot; &amp; Service | Spatryx Property Services'));
  assert.equal(one(html, 'property', 'og:image'), LOGO);
});

await check('end-to-end HTTP response to a crawler contains metadata in the initial HTML', async () => {
  const server = createServer(async (req, res) => {
    const simulatedRequest = new Request(`https://spatryx.com${req.url ?? '/'}`, {
      method: req.method ?? 'GET',
      headers: {
        'user-agent': req.headers['user-agent'] ?? '',
        'x-forwarded-host': 'spatryx.com',
        'x-forwarded-proto': 'https',
      },
    });
    const response = await handleShareRequest(simulatedRequest, {
      fetchImpl: mockFetch,
      env,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(await response.text());
  });

  const port = await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });

  const response = await fetch(`http://127.0.0.1:${port}/listings/modern-3-bedroom`, {
    headers: { 'user-agent': 'WhatsApp/2.23.10.0' },
  });
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.ok(html.includes(`<meta property="og:image" content="${COVER}" />`));
  assert.ok(html.includes('<meta property="og:title" content="Modern 3-bedroom apartment in Lekki | Spatryx" />'));
  assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}/listings/modern-3-bedroom" />`));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));

  await new Promise((resolve) => server.close(resolve));
});

console.log(`\n${cases.length} checks passed.`);
