// Offline smoke test: serve local assets only, never send usage events.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
process.chdir(path.resolve(__dirname, '..'));
for (const script of ['sync-site', 'sitemap']) {
  execFileSync(process.execPath, ['scripts/' + script + '.cjs', '--check'], { stdio: 'inherit' });
}

const origin = 'https://cryptowaveapp.com';
const routes = new Map([['/404', '404.html']]);
for (const line of fs.readFileSync('_redirects', 'utf8').trim().split(/\r?\n/)) {
  const [source, target] = line.split(' ');
  routes.set(target, source.slice(1));
}
const sprite = fs.readFileSync('css/fluent.svg', 'utf8');
const errors = new Set();
const trackedButtons = new Set();
async function run(browser) {
  const page = await browser.newPage({ hasTouch: true, isMobile: true });
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.add(page.url() + ': ' + error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort();
    const file = routes.get(url.pathname) || url.pathname.slice(1);
    if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ path: file });
    errors.add('Missing asset: ' + url.pathname);
    return route.abort();
  });
  for (const width of [375, 1366]) {
    await page.setViewportSize({ width, height: 768 });
    for (const route of routes.keys()) {
      await page.goto(origin + route);
      if (width === 375 && (route === '/' || route.startsWith('/pages/'))) {
        const { graph, visible, groups } = await page.evaluate(() => {
          const clean = el => el.textContent.replace(/\s+/g, ' ').trim();
          return {
            graph: [...document.querySelectorAll('script[type="application/ld+json"]')]
              .flatMap(el => JSON.parse(el.textContent)['@graph']),
            visible: [...document.querySelectorAll('details.faq-item')].map(el => [
              clean(el.querySelector('summary')), clean(el.querySelector('.faq-item__a')),
            ]),
            groups: document.querySelectorAll('.tool-faq .btn-group, .related-tools, .tool-related').length,
          };
        });
        const get = type => {
          const matches = graph.filter(node => node['@type'] === type);
          assert.equal(matches.length, 1, route + ': ' + type);
          return matches[0];
        };
        if (route === '/') {
          const list = get('ItemList').itemListElement;
          assert.deepEqual(list.map(item => item.position), list.map((_, i) => i + 1));
          const tools = [...routes.keys()].filter(url => url.startsWith('/pages/'));
          assert.deepEqual(list.map(item => item.url).sort(), tools.map(url => origin + url).sort());
        } else {
          get('WebApplication');
          get('BreadcrumbList');
          const faq = get('FAQPage').mainEntity;
          assert.deepEqual(faq.map(q => [q.name, q.acceptedAnswer.text]), visible, route);
          assert.ok(groups <= 1, route + ': duplicated related tools');
        }
      }
      const state = await page.evaluate(() => ({
        buttons: [...document.querySelectorAll('button[id]:is(.btn--primary,.btn--ghost):not(.btn--sm,.btn--icon)')]
          .map(button => button.dataset.countId || button.id),
        footer: [...document.querySelectorAll('footer a')].map(a => a.getAttribute('href')),
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        metadata: Boolean(document.title && document.querySelector('meta[name="description"]')?.content),
        theme: document.documentElement.dataset.theme,
        overflow: document.documentElement.scrollWidth > innerWidth,
        logo: document.querySelector('.navbar__brand-icon img')?.naturalWidth,
        active: [...document.querySelectorAll('.dropdown__menu a.active')].map(a => a.pathname),
        icons: [...document.querySelectorAll('.navbar__nav a, .dropdown__col-head, .related-tools__item')]
          .map(el => el.querySelector('use')?.getAttribute('href')?.split('#')[1]),
        links: [...document.links].filter(a => a.origin === location.origin).map(a => a.pathname),
        styles: [...document.styleSheets].some(sheet => sheet.href?.includes('/css/styles.css')),
      }));
      const key = width + ' ' + route;
      state.buttons.forEach(id => trackedButtons.add(id));
      const footer = ['/about', '/contact', '/privacy', '/terms'];
      if (route !== '/') footer.unshift('/');
      assert.deepEqual(state.footer, footer, key + ': footer links');
      if (route !== '/404' && (!state.metadata || state.canonical !== origin + route)) {
        errors.add(key + ': invalid page metadata');
      }
      if (!state.theme) errors.add(key + ': missing theme');
      if (state.overflow || !state.logo || !state.styles) errors.add(key + ': layout or asset failure');
      if (route.startsWith('/pages/') && !state.active.includes(route)) errors.add(key + ': inactive menu');
      for (const icon of state.icons) {
        if (!icon || !sprite.includes('<symbol id="' + icon + '"')) errors.add(key + ': invalid icon ' + icon);
      }
      for (const link of state.links) {
        if (!routes.has(link) && !fs.existsSync(link.slice(1))) errors.add(key + ': missing link ' + link);
      }
    }
    console.log(routes.size + ' pages at ' + width + 'px');
  }
  assert.deepEqual([...errors], []);
  assert.deepEqual([...trackedButtons].sort(), require('../worker/src/button-ids.json'),
    'Review the Worker allowlist when tracked buttons change');
  await page.setViewportSize({ width: 375, height: 750 });
  await page.goto(origin);
  await page.locator('.hamburger').tap();
  await page.locator('.dropdown > a[href="pages/password"]').tap();
  await page.locator('nav a[href="pages/word-count"]').tap();
  await page.waitForURL(origin + '/pages/word-count');
  await page.fill('#wc-input', 'one two three');
  assert.equal(await page.textContent('#wc-words'), '3');
  await page.locator('#wc-clear-btn').tap();
  assert.equal(await page.textContent('#wc-words'), '0');
  assert.deepEqual([...errors], []);
  console.log('Mobile navigation and word counter passed');
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  try { await run(browser); } finally { await browser.close(); }
})();
