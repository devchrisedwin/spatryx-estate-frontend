import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const workDir = mkdtempSync(path.join(tmpdir(), 'spatryx-vercel-middleware-'));
const outDir = path.join(workDir, 'var', 'task');
const tsconfigPath = path.join(workDir, 'tsconfig.json');

const tsconfig = {
  compilerOptions: {
    target: 'ES2022',
    lib: ['ES2022', 'DOM'],
    module: 'ESNext',
    moduleResolution: 'bundler',
    allowImportingTsExtensions: false,
    noEmit: false,
    strict: true,
    skipLibCheck: true,
    rootDir: root,
    outDir,
  },
  files: [
    path.join(root, 'middleware.ts'),
    path.join(root, 'src', 'lib', 'shareMiddleware.ts'),
    path.join(root, 'src', 'lib', 'shareMetadata.ts'),
  ],
};

writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2));

try {
  execFileSync(process.execPath, [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', tsconfigPath], {
    cwd: root,
    stdio: 'pipe',
  });

  const expected = [
    path.join(outDir, 'middleware.js'),
    path.join(outDir, 'src', 'lib', 'shareMiddleware.js'),
    path.join(outDir, 'src', 'lib', 'shareMetadata.js'),
  ];
  for (const file of expected) {
    assert.ok(existsSync(file), `Missing emitted runtime file: ${file}`);
  }

  const emittedFiles = [];
  const collect = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) collect(full);
      else if (entry.name.endsWith('.js')) emittedFiles.push(full);
    }
  };
  collect(outDir);

  let checkedImports = 0;
  for (const file of emittedFiles) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/g)) {
      const specifier = match[1];
      const target = path.resolve(path.dirname(file), specifier);
      assert.ok(existsSync(target), `Runtime import ${specifier} in ${file} resolves to missing ${target}`);
      checkedImports += 1;
    }
  }
  assert.ok(checkedImports >= 2, 'Expected emitted middleware imports to be verified');
  console.log(`PASS  ${emittedFiles.length} emitted JS files with ${checkedImports} valid relative imports`);

  const baseHtml = readFileSync(path.join(root, 'dist', 'index.html'), 'utf8');
  const fixtures = {
    'https://api.spatryx.com/services/property-verification': {
      name: 'Property verification',
      summary: 'Confirm ownership and inspect the property.',
      iconUrl: 'https://cdn.spatryx.com/services/verification.png',
    },
    'https://api.spatryx.com/listings/modern-3-bedroom': {
      title: 'Modern 3-bedroom apartment in Lekki',
      description: 'Bright apartment with a private balcony.',
      listingType: 'SALE',
      priceKobo: '8500000000',
      state: { name: 'Lagos' },
      lga: { name: 'Eti-Osa' },
      photos: [{ url: 'https://cdn.spatryx.com/listings/cover.jpg', isCover: true }],
    },
  };

  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input.url;
    if (url.endsWith('/index.html')) {
      return new Response(baseHtml, { status: 200, headers: { 'content-type': 'text/html' } });
    }
    if (url in fixtures) {
      return new Response(JSON.stringify({ success: true, data: fixtures[url] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('Not found', { status: 404 });
  };
  process.env.PUBLIC_SITE_URL = 'https://spatryx.com';
  process.env.VITE_API_BASE_URL = 'https://api.spatryx.com';

  const { default: middleware, config } = await import(pathToFileURL(path.join(outDir, 'middleware.js')).href);
  assert.ok(Array.isArray(config.matcher) && config.matcher.includes('/'), 'Middleware matcher preserved');

  const request = (pathname) =>
    new Request(`https://spatryx.com${pathname}`, {
      headers: {
        'user-agent': 'facebookexternalhit/1.1',
        'x-forwarded-host': 'spatryx.com',
        'x-forwarded-proto': 'https',
      },
    });

  const homeResponse = await middleware(request('/'));
  const homeHtml = await homeResponse.text();
  assert.equal(homeResponse.status, 200);
  assert.ok(homeHtml.includes('<meta property="og:image" content="https://spatryx.com/spatryx-logo.png" />'));
  assert.ok(homeHtml.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(homeHtml.includes('<link rel="canonical" href="https://spatryx.com/" />'));
  console.log('PASS  emitted middleware handles homepage / with OG and Twitter metadata');

  const propertyResponse = await middleware(request('/listings/modern-3-bedroom'));
  const propertyHtml = await propertyResponse.text();
  assert.equal(propertyResponse.status, 200);
  assert.ok(propertyHtml.includes('<meta property="og:title" content="Modern 3-bedroom apartment in Lekki | Spatryx" />'));
  assert.ok(propertyHtml.includes('<meta property="og:image" content="https://cdn.spatryx.com/listings/cover.jpg" />'));
  assert.ok(propertyHtml.includes('<link rel="canonical" href="https://spatryx.com/listings/modern-3-bedroom" />'));
  console.log('PASS  emitted middleware handles dynamic property URL with property-specific image');

  const serviceResponse = await middleware(request('/services/property-verification'));
  const serviceHtml = await serviceResponse.text();
  assert.equal(serviceResponse.status, 200);
  assert.ok(serviceHtml.includes('<meta property="og:image" content="https://cdn.spatryx.com/services/verification.png" />'));
  console.log('PASS  emitted middleware handles dynamic service URL');
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
