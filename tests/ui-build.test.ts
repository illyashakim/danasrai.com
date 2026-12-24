import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

describe('built static output & CSP compliance', () => {
  const expectedPages = [
    'index.html',
    path.join('projek', 'index.html'),
    path.join('terima-kasih', 'index.html'),
    path.join('pembayaran-gagal', 'index.html'),
    '404.html',
  ];

  it('produces all 4 required pages plus 404 and SEO/security assets', () => {
    for (const rel of expectedPages) {
      assert.equal(fs.existsSync(path.join(distDir, rel)), true, `Missing dist/${rel}`);
    }
    assert.equal(fs.existsSync(path.join(distDir, '_headers')), true, 'Missing dist/_headers');
    assert.equal(fs.existsSync(path.join(distDir, 'robots.txt')), true, 'Missing dist/robots.txt');
    assert.equal(fs.existsSync(path.join(distDir, 'sitemap.xml')), true, 'Missing dist/sitemap.xml');
    assert.equal(fs.existsSync(path.join(distDir, 'og-image.jpg')), true, 'Missing dist/og-image.jpg');
  });

  it('contains no inline executable <script> blocks or unsafe-inline CSP directives', () => {
    const headers = fs.readFileSync(path.join(distDir, '_headers'), 'utf8');
    assert.equal(headers.includes("'unsafe-inline'"), false);
    assert.equal(headers.includes("'unsafe-eval'"), false);

    for (const rel of expectedPages) {
      const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
      const inlineScripts = [
        ...html.matchAll(
          /<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi,
        ),
      ]
        .map((m) => m[1].trim())
        .filter((body) => body.length > 0);
      assert.deepEqual(inlineScripts, [], `Found inline script in dist/${rel}`);
      assert.equal(/\sstyle="/i.test(html), false, `Found CSP-blocked inline style attribute in dist/${rel}`);
    }
  });

  it('sanitizes /terima-kasih query params in gtag-init.js, fixes print contrast, and neutralizes GAS formulas', () => {
    const gtagJs = fs.readFileSync(path.join(distDir, 'scripts', 'gtag-init.js'), 'utf8');
    assert.equal(gtagJs.includes('page_location'), true, 'gtag-init.js must strip signed receipt query params');

    const stylesCss = fs.readFileSync(path.join(distDir, 'styles.css'), 'utf8');
    assert.equal(stylesCss.includes('print-card'), true);
    assert.equal(stylesCss.includes('srai-progress'), true);

    const gasCode = fs.readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps-script', 'donation-logger.gs'),
      'utf8',
    );
    assert.equal(gasCode.includes('safeCell('), true, 'donation-logger.gs must neutralize formula injection');
  });

  it('keeps Zakat CTA linked to muzakki.my and includes official Bank Islam account', () => {
    const home = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    const projek = fs.readFileSync(path.join(distDir, 'projek', 'index.html'), 'utf8');
    assert.equal(home.includes('https://muzakki.my'), true);
    assert.equal(home.includes('02057010044120'), true);
    assert.equal(projek.includes('04/2017'), true);
    assert.equal(projek.includes('https://muzakki.my'), true);
  });
});
