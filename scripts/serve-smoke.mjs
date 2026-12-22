#!/usr/bin/env node
/**
 * Smoke test of a served build (the production server, locally or live) in headless Chrome:
 *
 *   npm run build && npm run precompress && npm run serve &
 *   node scripts/serve-smoke.mjs                              # http://127.0.0.1:8080
 *   node scripts/serve-smoke.mjs https://hands.bye-bye.ca     # after a deploy
 *
 * - The page loads (window.__ready) with no console error, no exception, no CSP violation and no
 *   failed request; the document carries the CSP, Permissions-Policy camera=(self) and HSTS.
 * - Thumbnails load.
 * - Capture: "Use my camera" with Chrome's fake camera (a test pattern, so no hand is found):
 *   the MediaPipe .js/.wasm come from this origin as application/wasm, the hand model from
 *   storage.googleapis.com (or the self-hosted URL), and the tracker turns on. MediaPipe's own
 *   usage logging (odml.pa.googleapis.com), which the CSP blocks on purpose, is reported only.
 * Exit code 1 on any failure. Needs Google Chrome (playwright-core, channel 'chrome').
 */
import { chromium } from 'playwright-core';

const base = (process.argv[2] ?? 'http://127.0.0.1:8080').replace(/\/$/, '');
const origin = new URL(base).origin;
const TELEMETRY = /odml\.pa\.googleapis\.com/;

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.grantPermissions(['camera'], { origin });
  // CSP violations are reported as console errors too, but this names the directive.
  await context.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__cspViolations.push(`${e.effectiveDirective} blocked ${e.blockedURI || '(inline)'}`),
    );
  });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console: ${msg.text()}`);
    if (msg.type() === 'warning') console.log(`     [warning] ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`exception: ${err.message}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} ${r.failure()?.errorText ?? ''}`));
  const responses = [];
  page.on('response', (r) => responses.push(r));

  const doc = await page.goto(`${base}/?anim=0`, { waitUntil: 'load' });
  const headers = doc.headers();
  check('document 200', doc.status() === 200, String(doc.status()));
  check('CSP header', /script-src 'self' 'wasm-unsafe-eval'/.test(headers['content-security-policy'] ?? ''), headers['content-security-policy']?.slice(0, 60));
  check('Permissions-Policy camera=(self)', /camera=\(self\)/.test(headers['permissions-policy'] ?? ''), headers['permissions-policy']);
  check('HSTS', /max-age=\d+/.test(headers['strict-transport-security'] ?? ''), headers['strict-transport-security']);
  check('index.html no-cache', headers['cache-control'] === 'no-cache', headers['cache-control']);

  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.waitForTimeout(1000);
  const thumbs = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.includes('/thumbs/'));
    return { total: imgs.length, broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length };
  });
  check('thumbnails load', thumbs.total > 0 && thumbs.broken === 0, `${thumbs.total} shown, ${thumbs.broken} broken`);
  const asset = responses.find((r) => new URL(r.url()).pathname.startsWith('/assets/') && r.url().endsWith('.js'));
  check('hashed assets immutable', /immutable/.test(asset?.headers()['cache-control'] ?? ''), asset?.headers()['cache-control']);

  // Capture: the camera button loads MediaPipe and the model.
  const section = page.locator('.bb-capture');
  await section.scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Use my camera' }).click();
  const t0 = Date.now();
  let on = true;
  try {
    // The status says "Camera on (GPU|CPU)…" once the model runs; an error ends the wait too.
    await page.waitForFunction(
      () => {
        const text = document.querySelector('.bb-capture-status')?.textContent ?? '';
        if (/Camera on \(/.test(text)) return true;
        const off = [...document.querySelectorAll('.bb-capture button')].some((b) => b.textContent === 'Use my camera');
        if (off && !/Asking|Loading/.test(text)) throw new Error(text);
        return false;
      },
      null,
      { timeout: 90000 },
    );
  } catch {
    on = false;
  }
  const status = (await page.locator('.bb-capture-status').textContent()) ?? '';
  check('capture: the tracker turns on', on, `${status} — ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const wasm = responses.filter((r) => r.url().endsWith('.wasm'));
  check(
    'capture: .wasm from this origin as application/wasm',
    wasm.length > 0 && wasm.every((r) => r.url().startsWith(origin) && r.headers()['content-type'] === 'application/wasm'),
    wasm.map((r) => `${new URL(r.url()).pathname} ${r.headers()['content-type']} ${r.headers()['content-encoding'] ?? 'identity'}`).join(', '),
  );
  const model = responses.find((r) => /hand_landmarker\.task/.test(r.url()));
  check('capture: hand model fetched', model?.status() === 200, model ? `${new URL(model.url()).host} ${model.status()}` : 'not requested');
  await page.getByRole('button', { name: 'Stop camera' }).click().catch(() => {});

  // MediaPipe posts usage logs to odml.pa.googleapis.com when a task closes (and every minute);
  // the CSP blocks that on purpose (frames and usage stay in the page), so it is reported, not failed.
  const telemetry = (text) => TELEMETRY.test(text);
  const violations = await page.evaluate(() => window.__cspViolations);
  const blockedTelemetry = violations.filter(telemetry).length + problems.filter(telemetry).length;
  if (blockedTelemetry) console.log(`info MediaPipe usage logging to odml.pa.googleapis.com blocked by the CSP (${blockedTelemetry} messages)`);
  check('no CSP violation', violations.every(telemetry), violations.filter((v) => !telemetry(v)).join('; '));
  check('no console error, exception or failed request', problems.every(telemetry), problems.filter((p) => !telemetry(p)).join(' | '));
} finally {
  await browser.close();
}
console.log(failures ? `\n${failures} failure(s)` : '\nall checks passed');
process.exit(failures ? 1 : 0);
