// Test the actual production build at a synthetic intercepted canonical origin.
// No request is forwarded to the real site, GA, Clarity, Firebase or other services.
import assert from 'node:assert/strict';
import { stat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { expect } from '@playwright/test';

const root = await realpath(path.resolve('dist'));
const origin = 'https://tinystepslearning.com';
const tagId = 'G-5RMQVF1HGD';
const preferenceKey = 'ts.analytics.preference.v1';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
const requests = [];
try {
  // Exercise the production-only branch without altering shipping code.
  // All network requests are intercepted below before the page is opened.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { configurable: true, get: () => false });
  });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      requests.push({ kind: 'tag', id: url.searchParams.get('id') });
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.__tsMockTagLoaded = true;' });
    }
    if (/(^|\.)(google-analytics\.com|analytics\.google\.com|clarity\.ms|googletagmanager\.com|doubleclick\.net)$/.test(url.hostname)) {
      requests.push({ kind: 'unexpected-analytics', host: url.hostname });
      return route.abort();
    }
    if (url.origin !== origin || request.method() !== 'GET') return route.abort();
    const candidate = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (candidate !== root && !candidate.startsWith(root + path.sep)) return route.abort();
    const options = request.isNavigationRequest()
      ? [path.join(candidate, 'index.html'), candidate, path.join(root, 'index.html')]
      : [candidate];
    for (const file of options) {
      try {
        const resolved = await realpath(file);
        if (!resolved.startsWith(root + path.sep) || !(await stat(resolved)).isFile()) continue;
        return route.fulfill({ path: resolved });
      } catch { /* try the next local file */ }
    }
    return route.abort();
  });

  const page = await context.newPage();
  const commands = () => page.evaluate(() => (window.dataLayer || []).map(command => Array.from(command)));
  const events = async () => (await commands()).filter(command => command[0] === 'event');
  const disabled = () => page.evaluate(id => window['ga-disable-' + id] === true, tagId);
  const section = page.getByRole('region', { name: 'Optional analytics preferences' });
  const allow = page.getByRole('button', { name: 'Allow analytics', exact: true });
  const decline = page.getByRole('button', { name: 'Decline analytics', exact: true });

  await page.goto(origin + '/pricing?utm_source=chatgpt.com&token=synthetic-secret', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => requests.filter(r => r.kind === 'tag').length, { timeout: 30000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__tsMockTagLoaded === true)).toBe(true);
  await expect.poll(async () => (await events()).filter(c => c[1] === 'page_view').length).toBe(1);
  await expect(section).toHaveCount(0);
  assert.equal(await page.evaluate(key => localStorage.getItem(key), preferenceKey), null);
  const initialCommands = await commands();
  assert.ok(initialCommands.some(c => c[0] === 'consent' && c[1] === 'default' && !Object.hasOwn(c[2], 'analytics_storage') && c[2].ad_storage === 'denied' && c[2].ad_user_data === 'denied' && c[2].ad_personalization === 'denied' && !c[2].region));
  assert.equal(initialCommands.filter(c => c[0] === 'consent' && c[1] === 'default').length, 1);
  assert.ok(!initialCommands.some(c => c[0] === 'consent' && Object.hasOwn(c[2], 'analytics_storage')));
  const collected = await events();
  assert.ok(collected.every(c => c[2]?.send_to === tagId));
  assert.ok(collected.some(c => c[1] === 'page_view' && c[2].acquisition_source === 'chatgpt'));
  assert.ok(!JSON.stringify(collected).includes('synthetic-secret'));

  const navigate = async pathname => page.evaluate(pathname => {
    history.pushState({ ...history.state, idx: (history.state?.idx || 0) + 1 }, '', pathname);
    window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }, pathname);
  await navigate('/privacy-policy');
  await expect.poll(async () => (await events()).filter(c => c[1] === 'page_view').length).toBe(2);
  await expect(section).toHaveCount(0);
  await expect(allow).toHaveCount(0);
  await expect(decline).toHaveCount(0);
  assert.equal(await page.evaluate(key => localStorage.getItem(key), preferenceKey), null);

  await navigate('/free-letter-tracing-game-for-kids');
  await expect.poll(disabled, { timeout: 15000 }).toBe(true);
  const playCount = (await events()).length;
  await page.evaluate(() => window.dispatchEvent(new Event('scroll')));
  assert.equal((await events()).length, playCount);
  await navigate('/pricing');
  await expect.poll(disabled).toBe(false);
  await expect.poll(async () => (await events()).filter(c => c[1] === 'page_view').length).toBe(3);

  // Simulate an older open tab recording a refusal, not a new UI.
  await page.evaluate(key => {
    localStorage.setItem(key, 'denied');
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'denied', storageArea: localStorage }));
  }, preferenceKey);
  await expect.poll(disabled).toBe(true);
  const withdrawn = (await events()).length;
  await navigate('/privacy-policy');
  await expect(section).toHaveCount(0);
  await expect(allow).toHaveCount(0);
  await expect(decline).toHaveCount(0);
  assert.equal((await events()).length, withdrawn);
  assert.equal(await page.evaluate(key => localStorage.getItem(key), preferenceKey), 'denied');
  await page.goto(origin + '/login?token=synthetic-private-token', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => document.readyState)).toMatch(/interactive|complete/);
  assert.equal((await events()).length, 0);
  assert.deepEqual(requests, [{ kind: 'tag', id: tagId }]);
  console.log('C08 isolated production-build browser acceptance passed (mock tag, no live transport).');
} finally {
  await context.close();
  await browser.close();
}
